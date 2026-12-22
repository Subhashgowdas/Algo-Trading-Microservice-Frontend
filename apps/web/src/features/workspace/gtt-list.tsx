'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { Skeleton } from '@algotrade/ui/skeleton';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';

import { KEYS } from '@/features/paper-trading/paper-trading';
import {
  type ChangeBody,
  GTT_STATE_LABEL,
  type GttView,
  type PlanView,
  formatPrice,
  gttNote,
  gttSummary,
  isLiveGtt,
  newClientKey,
} from '@/features/paper-trading/model';
import { bff, errorMessage } from '@/lib/bff';
import { formatDateTime } from '@/lib/format';
import { decimalOnly } from '@/lib/number-input';

import { splitGtts, splitName } from './model';

/**
 * The GTTs a trader has at the broker: entries waiting for their price, and open positions' stops
 * and targets (one two-leg GTT each, so they last past the close). Each belongs to a plan: changing
 * it changes the plan, under the same rules (a change may only make the trade safer); deleting an
 * entry cancels its plan. A position's GTT is not deleted here: exit the position instead.
 */
export function GttList({ canTrade, live }: { canTrade: boolean; live: boolean }) {
  const gtts = useQuery({
    queryKey: KEYS.gtts,
    queryFn: ({ signal }) => bff<GttView[]>('trading/gtts', { signal }),
    refetchInterval: 5_000,
  });
  const { active, recent } = splitGtts(gtts.data ?? []);
  return (
    <Card>
      <CardHeader>
        <CardTitle>GTT</CardTitle>
        <CardDescription>
          Good-till-triggered orders at Zerodha. An entry waits, for up to a year, until the price
          reaches it. A position held overnight keeps its stop and target as one GTT: when one
          fires, the other stops.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        {live ? null : (
          <Alert tone="info">
            Paper has no GTTs. Switch to Zerodha, then choose GTT under “More” on a ticket.
          </Alert>
        )}
        {gtts.isError ? <Alert tone="error">{errorMessage(gtts.error)}</Alert> : null}
        {gtts.isPending ? <Skeleton className="h-24" /> : null}
        {gtts.data ? (
          <>
            <Group title="Active" empty="No GTT waiting at the broker.">
              {active.map((g) => (
                <GttRow key={g.id} gtt={g} canTrade={canTrade} />
              ))}
            </Group>
            {recent.length > 0 ? (
              <Group title="Recent" empty="">
                {recent.map((g) => (
                  <GttRow key={g.id} gtt={g} canTrade={false} />
                ))}
              </Group>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Group({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section className="grid gap-2">
      <h3 className="text-xs font-medium tracking-wide text-fg-subtle uppercase">{title}</h3>
      {children.length === 0 ? (
        <p className="text-sm text-fg-muted">{empty}</p>
      ) : (
        <ul className="grid gap-2">{children}</ul>
      )}
    </section>
  );
}

function GttRow({ gtt, canTrade }: { gtt: GttView; canTrade: boolean }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const name = splitName(gtt.instrument);
  const note = gttNote(gtt);
  const settled = gtt.state === 'ACTIVE' && !gtt.deleteRequested;
  const remove = useMutation({
    mutationFn: () => bff<PlanView>(`trading/plans/${gtt.planId}/cancel`, { method: 'POST' }),
    onSuccess: async (plan) => {
      if (plan.status === 'CANCELLED')
        toast.success(`${name.symbol}: GTT deleted, plan cancelled.`);
      else toast(`${name.symbol}: delete sent; waiting for the broker to confirm.`);
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <li className="rounded-md border border-border">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 text-sm">
        <span
          className={cn('w-10 text-xs font-semibold', gtt.side === 'BUY' ? 'text-up' : 'text-down')}
        >
          {gtt.side}
        </span>
        <span className="min-w-28">
          <span className="font-medium">{name.symbol}</span>{' '}
          <span className="text-xs text-fg-subtle">{name.exchange}</span>
        </span>
        <Badge tone="neutral">{gtt.role === 'ENTRY' ? 'Entry' : 'Stop & target (OCO)'}</Badge>
        <span className="text-xs text-fg-muted tabular-nums">{gttSummary(gtt)}</span>
        <Badge tone={isLiveGtt(gtt) ? 'accent' : gtt.state === 'FAILED' ? 'down' : 'neutral'}>
          {GTT_STATE_LABEL[gtt.state]}
        </Badge>
        <span className="ml-auto flex items-center gap-2">
          <span
            className="text-xs text-fg-subtle"
            title={`Updated ${formatDateTime(gtt.updatedAt)}`}
          >
            {formatDateTime(gtt.createdAt)}
          </span>
          {canTrade && isLiveGtt(gtt) ? (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={editing}
              disabled={!editing && !settled}
              title={settled ? undefined : 'Once the broker shows it active.'}
              onClick={() => setEditing((e) => !e)}
            >
              {editing ? 'Close' : gtt.role === 'ENTRY' ? 'Change trigger' : 'Change'}
            </Button>
          ) : null}
          {canTrade && isLiveGtt(gtt) && gtt.role === 'ENTRY' ? (
            <Button
              size="sm"
              variant="secondary"
              loading={remove.isPending}
              disabled={gtt.deleteRequested}
              onClick={() => remove.mutate()}
            >
              Delete
            </Button>
          ) : null}
        </span>
      </div>
      {note || (gtt.role === 'PROTECT' && isLiveGtt(gtt) && canTrade) ? (
        <p className="border-t border-border px-3 py-1.5 text-xs text-fg-muted" role="status">
          {note}
          {gtt.role === 'PROTECT' && isLiveGtt(gtt) && canTrade
            ? `${note ? ' ' : ''}It protects an open position: to remove it, exit the position.`
            : ''}
        </p>
      ) : null}
      {editing ? <GttChange gtt={gtt} onDone={() => setEditing(false)} /> : null}
    </li>
  );
}

/** A GTT's new prices, sent as a change of its plan (reviewed by the same rules). */
function GttChange({ gtt, onDone }: { gtt: GttView; onDone: () => void }) {
  const queryClient = useQueryClient();
  const entry = gtt.role === 'ENTRY';
  const [first, setFirst] = useState(String(gtt.triggerPrice));
  const [target, setTarget] = useState(gtt.targetTrigger === null ? '' : String(gtt.targetTrigger));
  const [clientKey, setClientKey] = useState(newClientKey);
  const [error, setError] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: (body: ChangeBody) =>
      bff<PlanView>(`trading/plans/${gtt.planId}/change`, { method: 'POST', body }),
    onSuccess: async (plan, body) => {
      const took =
        (body.entryPrice === undefined || plan.entryPrice === body.entryPrice) &&
        (body.stopPrice === undefined || plan.stopPrice === body.stopPrice) &&
        (body.targetPrice === undefined || plan.targetPrice === body.targetPrice);
      if (took) toast.success(`${splitName(gtt.instrument).symbol}: GTT changed at the broker.`);
      else toast(`${splitName(gtt.instrument).symbol}: the GTT kept its prices; see the plan.`);
      setClientKey(newClientKey());
      onDone();
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (e) => {
      setClientKey(newClientKey());
      setError(errorMessage(e));
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const a = Number(first.trim());
    const b = Number(target.trim());
    if (!(a > 0) || (!entry && !(b > 0))) {
      setError('Prices must be positive numbers.');
      return;
    }
    const body: ChangeBody = { clientKey };
    if (entry) {
      if (a !== gtt.triggerPrice) body.entryPrice = a;
    } else {
      if (a !== gtt.triggerPrice) body.stopPrice = a;
      if (b !== gtt.targetTrigger) body.targetPrice = b;
    }
    if (Object.keys(body).length === 1) {
      setError('These are the prices it already has.');
      return;
    }
    setError(null);
    send.mutate(body);
  };
  return (
    <form onSubmit={submit} className="grid gap-3 border-t border-border px-3 py-3 text-sm">
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label={entry ? 'Trigger (entry price)' : 'Stop loss'}>
          <Input
            inputMode="decimal"
            value={first}
            onChange={(e) => setFirst(decimalOnly(e.target.value))}
            disabled={send.isPending}
          />
        </FormField>
        {entry ? null : (
          <FormField label="Target">
            <Input
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(decimalOnly(e.target.value))}
              disabled={send.isPending}
            />
          </FormField>
        )}
      </div>
      <p className="text-xs text-fg-muted">
        {entry
          ? `The order placed when it fires is a limit at the new trigger. Last price sent: ${formatPrice(gtt.lastPrice)}.`
          : 'The stop can only move closer to the price, never away. Its limit is set just beyond the stop so it fills in a fast move.'}
      </p>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={send.isPending}>
          Send change
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
