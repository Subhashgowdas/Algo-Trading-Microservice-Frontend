'use client';

import type { BrokerAccountView, BrokerSummary } from '@algotrade/api-client';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, KeyRound, Plug, Unplug } from 'lucide-react';
import { useEffect, useState } from 'react';

import { ConfirmDialog } from '@/features/shared/confirm-dialog';
import { bff, errorMessage } from '@/lib/bff';
import { formatDateTime, formatTime } from '@/lib/format';

import { onBrokerMessage, startBrokerLogin } from './connect';
import { CredentialsForm } from './credentials-form';
import { brokerKeys } from './query-keys';

export function BrokerAccounts({
  initialCatalogue,
  initialAccounts,
}: {
  initialCatalogue: BrokerSummary[];
  initialAccounts: BrokerAccountView[];
}) {
  const queryClient = useQueryClient();
  const catalogue = useQuery({
    queryKey: brokerKeys.catalogue(),
    queryFn: ({ signal }) => bff<BrokerSummary[]>('brokers', { signal }),
    initialData: initialCatalogue,
    staleTime: 60 * 60_000, // the supported brokers rarely change
  });
  const accounts = useQuery({
    queryKey: brokerKeys.accounts(),
    queryFn: ({ signal }) => bff<BrokerAccountView[]>('broker-accounts', { signal }),
    initialData: initialAccounts,
  });

  // The broker login finishes in a popup (or another tab): refresh when it reports back.
  useEffect(
    () =>
      onBrokerMessage((message) => {
        void queryClient.invalidateQueries({ queryKey: brokerKeys.accounts() });
        if (message.type === 'connected') toast.success(`${message.broker} connected for today.`);
        else toast.error(message.message);
      }),
    [queryClient],
  );

  const byCode = new Map(accounts.data.map((a) => [a.brokerCode, a]));
  return (
    <div className="grid gap-4">
      {catalogue.data.map((broker) => (
        <BrokerCard
          key={broker.brokerCode}
          broker={broker}
          account={byCode.get(broker.brokerCode)}
        />
      ))}
      {catalogue.data.length === 0 ? (
        <p className="text-sm text-fg-muted">No brokers are available yet.</p>
      ) : null}
    </div>
  );
}

function BrokerCard({
  broker,
  account,
}: {
  broker: BrokerSummary;
  account: BrokerAccountView | undefined;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const code = broker.brokerCode ?? '';
  const name = broker.displayName ?? code;
  const path = `broker-accounts/${encodeURIComponent(code)}`;

  const refreshAccounts = () => queryClient.invalidateQueries({ queryKey: brokerKeys.accounts() });

  const connect = useMutation({
    mutationFn: () => startBrokerLogin(code),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const disconnect = useMutation({
    mutationFn: () => bff<void>(`${path}/session`, { method: 'DELETE' }),
    onSuccess: () => toast.success(`${name} disconnected.`),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: refreshAccounts,
  });
  const remove = useMutation({
    mutationFn: () => bff<void>(path, { method: 'DELETE' }),
    onSuccess: () => toast.success(`${name} removed.`),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: refreshAccounts,
  });

  const onSaved = (saved: BrokerAccountView) => {
    setEditing(false);
    queryClient.setQueryData<BrokerAccountView[]>(brokerKeys.accounts(), (list = []) => [
      ...list.filter((a) => a.brokerCode !== saved.brokerCode),
      saved,
    ]);
    void refreshAccounts();
    toast.success('Credentials saved. Now connect today’s session.');
  };

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="grid gap-1">
          <CardTitle>{name}</CardTitle>
          <CardDescription>
            {!account
              ? 'Add your API key and secret to connect.'
              : account.connected
                ? `Connected. The broker ends the session at ${formatTime(account.sessionExpiresAt)}.`
                : 'Credentials saved. Log in at the broker to trade today.'}
          </CardDescription>
        </div>
        {account ? (
          <Badge tone={account.connected ? 'up' : 'warn'}>
            {account.connected ? 'Connected' : 'Not connected'}
          </Badge>
        ) : (
          <Badge>Not set up</Badge>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        {!account || editing ? (
          <CredentialsForm
            broker={broker}
            account={account}
            onSaved={onSaved}
            onCancel={account ? () => setEditing(false) : undefined}
          />
        ) : (
          <>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-sm">
              {Object.entries(account.maskedFields ?? {}).map(([field, masked]) => (
                <div key={field} className="contents">
                  <dt className="text-fg-muted">{labelFor(broker, field)}</dt>
                  <dd className="font-mono text-xs leading-5">{masked}</dd>
                </div>
              ))}
              <dt className="text-fg-muted">Updated</dt>
              <dd>{formatDateTime(account.updatedAt)}</dd>
            </dl>
            <div className="flex flex-wrap gap-2">
              {account.connected ? (
                <Button
                  variant="secondary"
                  loading={disconnect.isPending}
                  onClick={() => disconnect.mutate()}
                >
                  <Unplug aria-hidden /> Disconnect
                </Button>
              ) : (
                <Button loading={connect.isPending} onClick={() => connect.mutate()}>
                  <Plug aria-hidden /> Connect {name}{' '}
                  <ExternalLink className="size-3.5 opacity-70" aria-hidden />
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
                title={`Remove ${name}?`}
                description="Deletes the saved credentials and ends today's broker session. Orders already placed at the broker are not affected."
                confirmLabel="Remove broker"
                onConfirm={() => remove.mutateAsync()}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function labelFor(broker: BrokerSummary, field: string): string {
  return broker.credentialFields?.find((f) => f.name === field)?.label ?? field;
}
