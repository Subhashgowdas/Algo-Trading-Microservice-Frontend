'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Input } from '@algotrade/ui/input';
import { Skeleton } from '@algotrade/ui/skeleton';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { KEYS, PlanTicket } from '@/features/paper-trading/paper-trading';
import {
  PAPER,
  STATUS_LABEL,
  brokerName,
  formatInr,
  newClientKey,
} from '@/features/paper-trading/model';
import { splitName } from '@/features/workspace/model';
import { bff, errorMessage } from '@/lib/bff';

import {
  type BasketView,
  type CheckView,
  type Draft,
  MAX_ITEMS,
  MAX_NAME,
  OUTCOME_LABEL,
  type PlaceView,
  bodyFor,
  draftsOf,
  isDirty,
  isLive,
  itemFromPlan,
  itemSummary,
  moveDraft,
  outcomeTone,
  placeSummary,
  savedKey,
  takenCount,
} from './model';

const BASKETS = [...KEYS.all, 'baskets'] as const;

/**
 * Saved baskets for the broker in use. A basket is a list of plans, each built on the same ticket
 * (and checked by the engine as it is typed). "Check" decides each item alone and prices those
 * the engine would take together; "Place all" places them in order, each a plan under every
 * rule, and stops at the first one refused, so a hedge is never left half placed blindly.
 */
export function Baskets({
  canTrade,
  broker,
  ready,
}: {
  canTrade: boolean;
  broker: string;
  ready: boolean;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<number | null>(null);
  const [name, setName] = useState('');
  const baskets = useQuery({
    queryKey: BASKETS,
    queryFn: ({ signal }) => bff<BasketView[]>('trading/baskets', { signal }),
  });
  const mine = (baskets.data ?? []).filter((b) => b.brokerCode === broker);
  const current = mine.find((b) => b.id === selected) ?? mine[0] ?? null;
  // A basket created during the first load would be missing from it: the refresh joins that load.
  const listed = !baskets.isPending;
  const create = useMutation({
    mutationFn: (basketName: string) =>
      bff<BasketView>('trading/baskets', {
        method: 'POST',
        body: { name: basketName, brokerCode: broker, items: [] },
      }),
    onSuccess: async (basket) => {
      setName('');
      setSelected(basket.id);
      await queryClient.invalidateQueries({ queryKey: BASKETS });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const onCreate = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && listed) create.mutate(name.trim());
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Card className="content-start">
        <CardHeader>
          <CardTitle>Baskets</CardTitle>
          <CardDescription>
            {broker === PAPER ? 'On paper.' : `At ${brokerName(broker)}, for real.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {baskets.isError ? <Alert tone="error">{errorMessage(baskets.error)}</Alert> : null}
          {baskets.isPending ? <Skeleton className="h-20" /> : null}
          {baskets.data && mine.length === 0 ? (
            <p className="text-sm text-fg-muted">No basket yet.</p>
          ) : null}
          <ul className="grid gap-1">
            {mine.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  aria-current={current?.id === b.id ? 'true' : undefined}
                  onClick={() => setSelected(b.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm',
                    current?.id === b.id
                      ? 'bg-surface-2 font-medium text-fg'
                      : 'text-fg-muted hover:bg-surface-2/60 hover:text-fg',
                  )}
                >
                  <span className="truncate">{b.name}</span>
                  <span className="text-xs text-fg-subtle tabular-nums">{b.items.length}</span>
                </button>
              </li>
            ))}
          </ul>
          {canTrade ? (
            <form onSubmit={onCreate} className="flex gap-2">
              <Input
                aria-label="New basket name"
                placeholder="New basket"
                maxLength={MAX_NAME}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                aria-label="Create the basket"
                disabled={!name.trim() || !listed}
                loading={create.isPending}
              >
                <Plus aria-hidden />
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
      {current ? (
        <BasketEditor
          key={savedKey(current)}
          basket={current}
          canTrade={canTrade}
          ready={ready}
          onDeleted={() => setSelected(null)}
        />
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-sm text-fg-muted">
            Create a basket to save plans you place together: a hedge, or a set of entries.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function BasketEditor({
  basket,
  canTrade,
  ready,
  onDeleted,
}: {
  basket: BasketView;
  canTrade: boolean;
  ready: boolean;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const live = basket.brokerCode !== PAPER;
  const [name, setName] = useState(basket.name);
  const [drafts, setDrafts] = useState<Draft[]>(() => draftsOf(basket));
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<'place' | 'delete' | null>(null);
  const [checked, setChecked] = useState<CheckView | null>(null);
  const [placed, setPlaced] = useState<PlaceView | null>(null);
  // One key per "Place all": a retry of the same press places nothing twice; renewed after an answer.
  const [runKey, setRunKey] = useState(newClientKey);
  const dirty = isDirty(basket, name, drafts);
  const byId = new Map(basket.items.map((i) => [i.id, i]));

  const refresh = () => queryClient.invalidateQueries({ queryKey: BASKETS });
  const save = useMutation({
    mutationFn: () =>
      bff<BasketView>(`trading/baskets/${basket.id}`, {
        method: 'PUT',
        body: bodyFor(name, basket.brokerCode, drafts),
      }),
    onSuccess: async () => {
      setChecked(null);
      toast.success('Basket saved.');
      await refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => bff<void>(`trading/baskets/${basket.id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast(`${basket.name} deleted. Plans it placed stay in your journal.`);
      onDeleted();
      await refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const check = useMutation({
    mutationFn: () => bff<CheckView>(`trading/baskets/${basket.id}/check`, { method: 'POST' }),
    onSuccess: (view) => setChecked(view),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const place = useMutation({
    mutationFn: () =>
      bff<PlaceView>(`trading/baskets/${basket.id}/place`, {
        method: 'POST',
        body: { clientKey: runKey },
      }),
    onSuccess: async (view) => {
      setRunKey(newClientKey());
      setConfirm(null);
      setChecked(null);
      setPlaced(view);
      if (view.complete) toast.success(`${basket.name}: ${placeSummary(view)}`);
      else toast.error(`${basket.name}: ${placeSummary(view)}`);
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (e) => {
      setConfirm(null);
      toast.error(errorMessage(e));
    },
  });

  const checks = new Map((checked?.items ?? []).map((c) => [c.itemId, c]));
  const results = new Map((placed?.results ?? []).map((r) => [r.itemId, r]));
  const toPlace = basket.items.filter((i) => !isLive(i)).length;

  return (
    <div className="grid content-start gap-5">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="grid min-w-0 flex-1 gap-1">
            {canTrade ? (
              <Input
                aria-label="Basket name"
                className="max-w-sm text-base font-medium"
                maxLength={MAX_NAME}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            ) : (
              <CardTitle>{basket.name}</CardTitle>
            )}
            <CardDescription>
              {live ? (
                <>
                  Placed at {brokerName(basket.brokerCode)} <Badge tone="down">Real money</Badge>
                </>
              ) : (
                'Placed on paper.'
              )}{' '}
              Items are placed in this order; placing stops at the first one refused.
            </CardDescription>
          </div>
          {canTrade ? (
            <div className="flex flex-wrap gap-2">
              {dirty ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setName(basket.name);
                    setDrafts(draftsOf(basket));
                  }}
                >
                  Undo changes
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                disabled={!dirty || !name.trim()}
                loading={save.isPending}
                onClick={() => save.mutate()}
              >
                Save
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Delete the basket"
                onClick={() => setConfirm(confirm === 'delete' ? null : 'delete')}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid gap-3">
          {confirm === 'delete' ? (
            <Alert tone="warn">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Delete {basket.name}? Plans it placed are kept.</span>
                <span className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                    Keep it
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={remove.isPending}
                    onClick={() => remove.mutate()}
                  >
                    Delete
                  </Button>
                </span>
              </div>
            </Alert>
          ) : null}
          {drafts.length === 0 ? (
            <p className="text-sm text-fg-muted">No plans in this basket yet.</p>
          ) : (
            <ol className="grid gap-2">
              {drafts.map((d, index) => {
                const saved = d.id === null ? undefined : byId.get(d.id);
                const c = d.id === null ? undefined : checks.get(d.id);
                const r = d.id === null ? undefined : results.get(d.id);
                const name2 = splitName(d.request.instrument);
                return (
                  <li
                    key={d.id ?? `new-${index}`}
                    className="grid gap-1 rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span className="text-xs text-fg-subtle tabular-nums">{index + 1}</span>
                        <span className="font-medium">{name2.symbol}</span>
                        <span className="text-xs text-fg-subtle">{name2.exchange}</span>
                        {d.id === null ? <Badge tone="accent">Not saved</Badge> : null}
                        {saved?.planStatus ? (
                          <Badge tone={isLive(saved) ? 'up' : 'neutral'}>
                            Plan {saved.planId}: {STATUS_LABEL[saved.planStatus]}
                          </Badge>
                        ) : null}
                        {r ? (
                          <Badge tone={outcomeTone(r.outcome)}>{OUTCOME_LABEL[r.outcome]}</Badge>
                        ) : null}
                      </div>
                      {canTrade ? (
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Move ${name2.symbol} up`}
                            disabled={index === 0}
                            onClick={() => setDrafts((all) => moveDraft(all, index, -1))}
                          >
                            <ArrowUp aria-hidden />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Move ${name2.symbol} down`}
                            disabled={index === drafts.length - 1}
                            onClick={() => setDrafts((all) => moveDraft(all, index, 1))}
                          >
                            <ArrowDown aria-hidden />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Remove ${name2.symbol}`}
                            onClick={() => setDrafts((all) => all.filter((_, i) => i !== index))}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                    <div
                      className={cn('text-xs', d.request.side === 'LONG' ? 'text-up' : 'text-down')}
                    >
                      {itemSummary(d.request)}
                    </div>
                    {c ? <CheckLine check={c} /> : null}
                    {r?.message ? (
                      <div
                        className={cn(
                          'text-xs',
                          r.outcome === 'NOT_SENT' ? 'text-fg-muted' : 'text-down',
                        )}
                      >
                        {r.message}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
          {canTrade ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                size="sm"
                variant="ghost"
                disabled={drafts.length >= MAX_ITEMS}
                aria-expanded={adding}
                onClick={() => setAdding((a) => !a)}
              >
                <Plus aria-hidden /> {adding ? 'Close the ticket' : 'Add a plan'}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                {dirty ? <span className="text-xs text-warn">Save the basket first.</span> : null}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={dirty || basket.items.length === 0 || !ready}
                  loading={check.isPending}
                  onClick={() => check.mutate()}
                >
                  Check margin
                </Button>
                <Button
                  size="sm"
                  variant={live ? 'danger' : 'primary'}
                  disabled={dirty || toPlace === 0 || !ready}
                  onClick={() => setConfirm(confirm === 'place' ? null : 'place')}
                >
                  Place all
                </Button>
              </div>
            </div>
          ) : null}
          {confirm === 'place' ? (
            <Alert tone={live ? 'warn' : 'info'}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  Place {toPlace} plan{toPlace === 1 ? '' : 's'}
                  {live ? ` at ${brokerName(basket.brokerCode)} with real money` : ' on paper'}?
                  Each is checked again by the engine; placing stops at the first one refused.
                  {toPlace < basket.items.length
                    ? ` ${basket.items.length - toPlace} still waiting or open are skipped.`
                    : ''}
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                    Not now
                  </Button>
                  <Button
                    size="sm"
                    variant={live ? 'danger' : 'primary'}
                    loading={place.isPending}
                    onClick={() => place.mutate()}
                  >
                    Place {toPlace}
                  </Button>
                </span>
              </div>
            </Alert>
          ) : null}
          {placed ? (
            <p className={cn('text-sm', placed.complete ? 'text-up' : 'text-down')} role="status">
              {placeSummary(placed)}
            </p>
          ) : null}
        </CardContent>
      </Card>
      {checked ? <MarginCard view={checked} broker={basket.brokerCode} /> : null}
      {adding && canTrade ? (
        <PlanTicket
          canTrade={canTrade}
          broker={basket.brokerCode}
          ready={ready}
          onAdd={(body) => {
            setDrafts((all) => [...all, { id: null, request: itemFromPlan(body) }]);
            toast(`${splitName(body.instrument).symbol} added. Save the basket to keep it.`);
          }}
        />
      ) : null}
    </div>
  );
}

function CheckLine({ check }: { check: CheckView['items'][number] }) {
  if (check.error) return <div className="text-xs text-down">{check.error}</div>;
  const d = check.decision;
  if (!d) return null;
  if (!d.approved) {
    const failed = d.checks.filter((c) => !c.passed).map((c) => c.message);
    return <div className="text-xs text-down">Would be refused: {failed.join(' ')}</div>;
  }
  return (
    <div className="text-xs text-fg-muted tabular-nums">
      Would be taken: {d.quantity} at {formatInr(d.entryPrice)}, risking {formatInr(d.riskAmount)}
      {check.margin !== null ? ` · margin ${formatInr(check.margin)}` : ''}
    </div>
  );
}

function MarginCard({ view, broker }: { view: CheckView; broker: string }) {
  const taken = takenCount(view);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Margin</CardTitle>
        <CardDescription>
          {taken} of {view.items.length} would be taken now. {view.note}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <dl className="grid grid-cols-2 gap-3 text-sm tabular-nums sm:grid-cols-4">
          <Figure label="One at a time" value={formatInr(view.separate)} />
          <Figure label="Together" value={formatInr(view.combined)} strong />
          <Figure
            label="Hedge benefit"
            value={formatInr(view.benefit)}
            tone={view.benefit ? 'up' : undefined}
          />
          <Figure
            label={broker === PAPER ? 'Paper cash' : 'Free funds'}
            value={formatInr(view.available)}
            tone={view.enough === false ? 'down' : undefined}
          />
        </dl>
        {view.enough === false ? (
          <Alert tone="warn">
            Not enough free funds for the basket together: some items would be refused or rejected
            by the broker.
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Figure({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: 'up' | 'down';
}) {
  return (
    <div>
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd
        className={cn(
          strong && 'text-base font-medium',
          tone === 'up' && 'text-up',
          tone === 'down' && 'text-down',
        )}
      >
        {value}
      </dd>
    </div>
  );
}
