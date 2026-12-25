'use client';

import type { BrokerAccountView, BrokerSummary } from '@algotrade/api-client';
import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { CopyField } from '@algotrade/ui/copy-field';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ExternalLink, KeyRound, Plug, Plus, Unplug } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { ConfirmDialog } from '@/features/shared/confirm-dialog';
import { bff, errorMessage } from '@/lib/bff';
import { currentState, earlyKiteLogin, isLive } from '@/lib/broker-session';
import { formatDateTime } from '@/lib/format';

import { brokerGuide, redirectUrl, UPCOMING_BROKERS } from './broker-directory';
import { onBrokerMessage, startBrokerLogin } from './connect';
import { CredentialsForm } from './credentials-form';
import { brokerKeys } from './query-keys';
import { STATE_DISPLAY, stateDetail, type Tone } from './session-display';
import { useNow } from './use-broker-accounts';

export function BrokerAccounts({
  initialCatalogue,
  initialAccounts,
  appOrigin,
}: {
  initialCatalogue: BrokerSummary[];
  initialAccounts: BrokerAccountView[];
  appOrigin: string;
}) {
  const queryClient = useQueryClient();
  const { data: catalogue } = useQuery({
    queryKey: brokerKeys.catalogue(),
    queryFn: ({ signal }) => bff<BrokerSummary[]>('brokers', { signal }),
    initialData: initialCatalogue,
    staleTime: 60 * 60_000, // the supported brokers rarely change
  });
  const { data: accounts } = useQuery({
    queryKey: brokerKeys.accounts(),
    queryFn: ({ signal }) => bff<BrokerAccountView[]>('broker-accounts', { signal }),
    initialData: initialAccounts,
  });

  // The broker login finishes in a popup (or another tab): refresh when it reports back.
  useEffect(
    () =>
      onBrokerMessage((message) => {
        void queryClient.invalidateQueries({ queryKey: brokerKeys.accounts() });
        if (message.type === 'connected')
          toast.success(`${brokerGuide(message.broker).name} connected for today.`);
        else toast.error(message.message);
      }),
    [queryClient],
  );

  const added = new Set(accounts.map((a) => a.brokerCode));
  const available = catalogue.filter((b) => b.brokerCode && !added.has(b.brokerCode));
  const byCode = new Map(catalogue.map((b) => [b.brokerCode, b]));

  return (
    <div className="grid gap-6">
      {accounts.length > 0 ? (
        <section className="grid gap-3" aria-label="Your brokers">
          {accounts.map((account) => {
            const broker = byCode.get(account.brokerCode);
            return broker ? (
              <AccountCard
                key={account.brokerCode}
                broker={broker}
                account={account}
                appOrigin={appOrigin}
              />
            ) : null;
          })}
        </section>
      ) : null}
      <AddBroker
        available={available}
        addedCodes={added}
        catalogue={catalogue}
        appOrigin={appOrigin}
        firstTime={accounts.length === 0}
      />
    </div>
  );
}

// ------------------------------------------------------------------ add a broker

function AddBroker({
  available,
  addedCodes,
  catalogue,
  appOrigin,
  firstTime,
}: {
  available: BrokerSummary[];
  addedCodes: Set<string | undefined>;
  catalogue: BrokerSummary[];
  appOrigin: string;
  firstTime: boolean;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string>(
    firstTime ? (available[0]?.brokerCode ?? '') : '',
  );
  const broker = available.find((b) => b.brokerCode === selected);

  const onSaved = (saved: BrokerAccountView) => {
    queryClient.setQueryData<BrokerAccountView[]>(brokerKeys.accounts(), (list = []) => [
      ...list.filter((a) => a.brokerCode !== saved.brokerCode),
      saved,
    ]);
    void queryClient.invalidateQueries({ queryKey: brokerKeys.accounts() });
    setSelected('');
    toast.success('Credentials saved. Now connect today’s session.');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Plus className="size-4 text-accent" aria-hidden />{' '}
          {firstTime ? 'Connect your first broker' : 'Add another broker'}
        </CardTitle>
        <CardDescription>
          Choose your broker; we show exactly what to set up in its developer console.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <label className="grid gap-1.5">
          <span className="text-xs font-medium text-fg-muted">Broker</span>
          <div className="relative">
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="h-10 w-full appearance-none rounded-md border border-border bg-surface pr-9 pl-3 text-sm text-fg outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Select a broker…</option>
              {catalogue.map((b) => {
                const guide = brokerGuide(b.brokerCode ?? '', b.displayName);
                const isAdded = addedCodes.has(b.brokerCode);
                return (
                  <option key={b.brokerCode} value={b.brokerCode} disabled={isAdded}>
                    {`${guide.name} (${guide.product})${isAdded ? ' · added' : ''}`}
                  </option>
                );
              })}
              <optgroup label="Coming soon">
                {UPCOMING_BROKERS.map((name) => (
                  <option key={name} value={`soon:${name}`} disabled>
                    {name}
                  </option>
                ))}
              </optgroup>
            </select>
            <ChevronDown
              className="pointer-events-none absolute top-3 right-3 size-4 text-fg-subtle"
              aria-hidden
            />
          </div>
        </label>
        {broker ? (
          <BrokerSetup
            broker={broker}
            appOrigin={appOrigin}
            onSaved={onSaved}
            onCancel={() => setSelected('')}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function BrokerSetup({
  broker,
  appOrigin,
  onSaved,
  onCancel,
}: {
  broker: BrokerSummary;
  appOrigin: string;
  onSaved: (account: BrokerAccountView) => void;
  onCancel: () => void;
}) {
  const code = broker.brokerCode ?? '';
  const guide = brokerGuide(code, broker.displayName);
  return (
    <ol className="grid gap-5">
      <Step n={1} title={`Create an app in the ${guide.consoleName}`}>
        {guide.consoleUrl ? (
          <a
            href={guide.consoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
          >
            Open {guide.consoleName} <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </Step>
      <Step n={2} title="Set the app's Redirect URL to">
        <RedirectUrl appOrigin={appOrigin} code={code} brokerName={guide.name} />
      </Step>
      <Step n={3} title="Paste the app's API key and secret">
        <CredentialsForm broker={broker} onSaved={onSaved} onCancel={onCancel} />
      </Step>
    </ol>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] gap-x-3 gap-y-2">
      <span className="num grid size-7 place-items-center rounded-full border border-accent/40 bg-accent/10 text-xs font-semibold text-accent">
        {n}
      </span>
      <p className="self-center text-sm font-medium">{title}</p>
      <div className="col-start-2 min-w-0">{children}</div>
    </li>
  );
}

function RedirectUrl({
  appOrigin,
  code,
  brokerName,
}: {
  appOrigin: string;
  code: string;
  brokerName: string;
}) {
  return (
    <div className="grid gap-1.5">
      <CopyField value={redirectUrl(appOrigin, code)} label={`${brokerName} redirect URL`} />
      <p className="text-xs text-fg-subtle">
        {brokerName} always returns to the URL saved in your app, so it must match exactly (scheme,
        host and port). Use AlgoTrade at {appOrigin} when you connect.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ an added broker

function AccountCard({
  broker,
  account,
  appOrigin,
}: {
  broker: BrokerSummary;
  account: BrokerAccountView;
  appOrigin: string;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const code = broker.brokerCode ?? '';
  const guide = brokerGuide(code, broker.displayName);
  const path = `broker-accounts/${encodeURIComponent(code)}`;
  const refresh = () => queryClient.invalidateQueries({ queryKey: brokerKeys.accounts() });

  const connect = useMutation({
    mutationFn: () => startBrokerLogin(code),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const disconnect = useMutation({
    mutationFn: () => bff<void>(`${path}/session`, { method: 'DELETE' }),
    onSuccess: () => toast.success(`${guide.name} disconnected.`),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: () => bff<void>(path, { method: 'DELETE' }),
    onSuccess: () => toast.success(`${guide.name} removed.`),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: refresh,
  });

  const now = useNow();
  const state = currentState(account, now);
  const display = STATE_DISPLAY[state];
  const live = isLive(state);

  return (
    <Card className={cn('border-l-4', CARD_EDGE[display.tone])}>
      <CardHeader className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-semibold">
          {guide.name.charAt(0)}
        </span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          <CardTitle>{guide.name}</CardTitle>
          <CardDescription>{stateDetail(account, state, now)}</CardDescription>
        </div>
        <Badge tone={display.tone}>{display.label}</Badge>
      </CardHeader>
      <CardContent className="grid gap-4">
        {editing ? (
          <CredentialsForm
            broker={broker}
            account={account}
            onSaved={() => {
              setEditing(false);
              void refresh();
              toast.success('Credentials updated.');
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-sm">
              {Object.entries(account.maskedFields ?? {}).map(([field, masked]) => (
                <div key={field} className="contents">
                  <dt className="text-fg-muted">
                    {broker.credentialFields?.find((f) => f.name === field)?.label ?? field}
                  </dt>
                  <dd className="font-mono text-xs leading-5">{masked}</dd>
                </div>
              ))}
              <dt className="text-fg-muted">Last login</dt>
              <dd>{formatDateTime(account.lastConnectedAt)}</dd>
              <dt className="text-fg-muted">Updated</dt>
              <dd>{formatDateTime(account.updatedAt)}</dd>
            </dl>
            {!live && earlyKiteLogin(code, now) ? (
              <Alert tone="warn">
                Zerodha clears sessions made before about 7:00 AM. If you log in now, you may need
                to log in again after 7:00.
              </Alert>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {live ? (
                <Button
                  variant="secondary"
                  loading={disconnect.isPending}
                  onClick={() => disconnect.mutate()}
                >
                  <Unplug aria-hidden /> Disconnect
                </Button>
              ) : (
                <Button loading={connect.isPending} onClick={() => connect.mutate()}>
                  <Plug aria-hidden /> {state === 'EXPIRED' ? 'Reconnect' : 'Connect'} {guide.name}
                </Button>
              )}
              <Button variant="ghost" onClick={() => setEditing(true)}>
                <KeyRound aria-hidden /> Change credentials
              </Button>
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" className="text-down hover:text-down">
                    Remove
                  </Button>
                }
                title={`Remove ${guide.name}?`}
                description="Deletes the saved credentials and ends today's broker session. Orders already placed at the broker are not affected."
                confirmLabel="Remove broker"
                onConfirm={() => remove.mutateAsync()}
              />
            </div>
            <details className="group rounded-lg border border-border bg-bg/40">
              <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-xs font-medium text-fg-muted [&::-webkit-details-marker]:hidden">
                App setup: redirect URL
                <ChevronDown
                  className="size-4 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="border-t border-border p-3">
                <RedirectUrl appOrigin={appOrigin} code={code} brokerName={guide.name} />
              </div>
            </details>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** The card's left edge shows the session state at a glance. */
const CARD_EDGE: Record<Tone, string> = {
  up: 'border-l-up',
  warn: 'border-l-warn',
  down: 'border-l-down',
  neutral: 'border-l-border',
};
