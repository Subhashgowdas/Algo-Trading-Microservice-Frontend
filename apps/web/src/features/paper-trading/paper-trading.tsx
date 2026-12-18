'use client';

import { ApiError } from '@algotrade/domain/problem';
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
import { Check as CheckIcon, Plug, X } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';

import { startBrokerLogin } from '@/features/brokers/connect';
import { brokerKeys } from '@/features/brokers/query-keys';
import { useBrokerAccounts, useNow } from '@/features/brokers/use-broker-accounts';
import { bff, errorMessage } from '@/lib/bff';
import { earlyKiteLogin } from '@/lib/broker-session';
import { formatDateTime, formatTime } from '@/lib/format';

import {
  BROKER_LOGIN_REQUIRED,
  type BrokerReadiness,
  type Decision,
  PAPER,
  EMPTY_TICKET,
  EXIT_REASON_LABEL,
  type EventView,
  type JournalCheck,
  type KillSwitchView,
  ORDER_STATUS_LABEL,
  type PlanBody,
  type PlanList,
  type PlanView,
  type Quote,
  type StatusView,
  type Ticket,
  STATUS_LABEL,
  brokerChoices,
  brokerName,
  brokerReadiness,
  byLayer,
  formatInr,
  formatPnl,
  formatPrice,
  isUnsettled,
  killSwitchState,
  newClientKey,
  parsePrices,
  planNote,
  rewardToRisk,
  toBody,
  usedShare,
} from './model';

const KEYS = {
  all: ['trading'] as const,
  status: (broker: string) => ['trading', 'status', broker] as const,
  brokers: ['trading', 'brokers'] as const,
  killSwitch: ['trading', 'kill-switch'] as const,
  plans: (view: PlanList) => ['trading', 'plans', view] as const,
  events: (id: number) => ['trading', 'events', id] as const,
  prices: ['trading', 'prices'] as const,
  check: (bodyKey: string | null) => ['trading', 'check', bodyKey] as const,
  journalCheck: (id: number) => ['trading', 'journal-check', id] as const,
};

/** A live broker answered that today's login is missing. */
function needsLogin(error: unknown): boolean {
  return error instanceof ApiError && error.code === BROKER_LOGIN_REQUIRED;
}

/**
 * Trading: plan a trade, see every discipline check before sending it, and follow it through
 * fills, stop and target. Paper (simulated prices, no real money) or a live broker such as
 * Zerodha, judged by the same engine on that broker's price and funds.
 *
 * Paper is chosen on every visit: real money is picked on purpose, never left over from last time.
 */
export function PaperTrading({ canTrade }: { canTrade: boolean }) {
  const queryClient = useQueryClient();
  const [broker, setBroker] = useState(PAPER);
  const brokers = useQuery({
    queryKey: KEYS.brokers,
    queryFn: ({ signal }) => bff<string[]>('trading/brokers', { signal }),
    staleTime: 5 * 60_000,
  });
  const choices = brokerChoices(brokers.data);
  const accounts = useBrokerAccounts();
  const now = useNow();
  const readiness = brokerReadiness(broker, accounts.data, now);
  const live = broker !== PAPER;

  // Logged in (from the popup or another tab): ask again for the funds and the checks.
  useEffect(() => {
    if (readiness === 'live') void queryClient.invalidateQueries({ queryKey: KEYS.all });
  }, [readiness, queryClient]);

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Trading</h1>
          <p className="text-sm text-fg-muted">
            No plan, no order: every trade states its entry, stop, target and reason, and passes
            your{' '}
            <Link href="/app/settings/trading" className="text-accent hover:underline">
              trading rules
            </Link>{' '}
            before it is placed.{' '}
            {live
              ? `Checked on ${brokerName(broker)}'s live price and your funds there.`
              : 'Prices here are simulated.'}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {choices.length > 1 ? (
            <Segmented
              label="Broker"
              value={broker}
              options={choices.map((code) => ({
                value: code,
                label: brokerName(code),
                className: code === PAPER ? undefined : 'bg-down text-white',
              }))}
              onChange={setBroker}
              disabled={false}
            />
          ) : null}
          {live ? (
            <Badge tone="down">{brokerName(broker)} · real money</Badge>
          ) : (
            <Badge tone="warn">Paper · no real money</Badge>
          )}
        </div>
      </div>
      {canTrade ? null : (
        <Alert tone="info">
          Your role can look but not trade. Ask an admin for a role with “Place orders”.
        </Alert>
      )}
      {live && readiness !== 'live' ? (
        <BrokerLoginPrompt broker={broker} readiness={readiness} now={now} />
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-6">
          <PlanTicket canTrade={canTrade} broker={broker} ready={readiness !== 'login' && readiness !== 'setup'} />
          <Plans canTrade={canTrade} />
        </div>
        <div className="grid content-start gap-6">
          <KillSwitchPanel canTrade={canTrade} />
          <DisciplinePanel broker={broker} readiness={readiness} />
          {live ? (
            <BrokerFundsPanel broker={broker} readiness={readiness} />
          ) : (
            <>
              <PricesPanel canTrade={canTrade} />
              <AccountPanel canTrade={canTrade} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Today's broker login is missing: the button opens the broker's login in a popup. */
function BrokerLoginPrompt({
  broker,
  readiness,
  now,
}: {
  broker: string;
  readiness: BrokerReadiness;
  now: number;
}) {
  const name = brokerName(broker);
  const connect = useMutation({
    mutationFn: () => startBrokerLogin(broker),
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (readiness === 'setup') {
    return (
      <Alert tone="warn">
        <span className="flex flex-wrap items-center justify-between gap-3">
          <span>{name} is not connected yet. Add its API key and secret once, then log in each day.</span>
          <Button asChild size="sm">
            <Link href="/app/settings/brokers">Connect {name}</Link>
          </Button>
        </span>
      </Alert>
    );
  }
  return (
    <Alert tone="warn">
      <span className="grid gap-2">
        <span className="flex flex-wrap items-center justify-between gap-3">
          <span>
            Log in to {name} to trade there today. Broker sessions end every morning, so each day
            needs one login.
          </span>
          <Button size="sm" loading={connect.isPending} onClick={() => connect.mutate()}>
            <Plug aria-hidden /> Log in to {name}
          </Button>
        </span>
        {earlyKiteLogin(broker, now) ? (
          <span className="text-xs">
            Zerodha clears sessions made before about 7:00 AM: a login now may need repeating after
            7:00.
          </span>
        ) : null}
      </span>
    </Alert>
  );
}

// ------------------------------------------------------------------ plan ticket

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

function PlanTicket({
  canTrade,
  broker,
  ready,
}: {
  canTrade: boolean;
  broker: string;
  /** False while a live broker needs today's login: nothing can be checked or placed there. */
  ready: boolean;
}) {
  const queryClient = useQueryClient();
  const [ticket, setTicket] = useState<Ticket>(EMPTY_TICKET);
  // Kept across retries of the same ticket, so a double click or a resend places one plan;
  // renewed once the server has answered.
  const [clientKey, setClientKey] = useState(newClientKey);
  const body = toBody(ticket, broker);
  // The engine is asked again 400 ms after the trader stops typing. Compared as text: the body
  // object is built anew on every render.
  const bodyKey = body === null ? null : JSON.stringify(body);
  const checkedKey = useDebounced(bodyKey, 400);
  const settled = checkedKey === bodyKey;
  const preview = useQuery({
    queryKey: KEYS.check(checkedKey),
    queryFn: ({ signal }) =>
      bff<Decision>('trading/plans/check', {
        method: 'POST',
        body: JSON.parse(checkedKey ?? '{}') as PlanBody & Record<string, unknown>,
        signal,
      }),
    enabled: canTrade && ready && checkedKey !== null,
    staleTime: 2_000,
    retry: false,
  });

  const submit = useMutation({
    mutationFn: (plan: PlanBody) =>
      bff<PlanView>('trading/plans', { method: 'POST', body: { ...plan, clientKey } }),
    onSuccess: async (plan) => {
      setClientKey(newClientKey());
      if (plan.status === 'REJECTED') {
        const failed = plan.checks.filter((c) => !c.passed).map((c) => c.message);
        toast.error(`Plan rejected: ${failed[0] ?? 'a rule was not met'}`);
      } else if (plan.status === 'FAILED') {
        toast.error(`${plan.instrument}: ${plan.statusMessage ?? 'the entry did not reach the broker'}`);
      } else if (plan.orders.some(isUnsettled)) {
        toast(`${plan.instrument}: checking the entry with the broker. It is never sent twice.`);
        setTicket((t) => ({ ...EMPTY_TICKET, instrument: t.instrument }));
      } else {
        const at = plan.brokerCode === PAPER ? '' : ` at ${brokerName(plan.brokerCode)}`;
        toast.success(
          plan.status === 'OPEN'
            ? `${plan.instrument}: ${plan.quantity} filled${at} at ${formatPrice(plan.entryFillPrice)}. Stop and target placed.`
            : plan.entryType === 'LIMIT'
              ? `${plan.instrument}: limit order for ${plan.quantity} placed${at} at ${formatPrice(plan.entryPrice)}.`
              : `${plan.instrument}: market order for ${plan.quantity} sent${at}.`,
        );
        setTicket((t) => ({ ...EMPTY_TICKET, instrument: t.instrument }));
      }
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: async (error) => {
      toast.error(errorMessage(error));
      // The broker session ended under us: the accounts say so now, and the prompt appears.
      if (needsLogin(error)) await queryClient.invalidateQueries({ queryKey: brokerKeys.all });
    },
  });

  const set = (patch: Partial<Ticket>) => setTicket((t) => ({ ...t, ...patch }));
  const decision = settled && bodyKey !== null ? preview.data : undefined;
  const ratio = body
    ? rewardToRisk(
        body.side,
        decision?.entryPrice ?? body.entryPrice ?? null,
        body.stopPrice,
        body.targetPrice,
      )
    : null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (body) submit.mutate(body);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan a trade{broker === PAPER ? '' : ` at ${brokerName(broker)}`}</CardTitle>
        <CardDescription>
          Leave quantity empty and the engine sizes the position to your tightest limit.
          {broker === PAPER ? null : ' Delivery (CNC) orders, placed at the broker for real.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <FormField label="Instrument" hint="Exchange and symbol, e.g. NSE:INFY">
              <Input
                value={ticket.instrument}
                onChange={(e) => set({ instrument: e.target.value })}
                placeholder="NSE:INFY"
                autoComplete="off"
                spellCheck={false}
                className="uppercase"
                disabled={!canTrade}
              />
            </FormField>
            <Segmented
              label="Side"
              value={ticket.side}
              options={[
                { value: 'LONG', label: 'Buy', className: 'bg-up text-black' },
                { value: 'SHORT', label: 'Sell', className: 'bg-down text-white' },
              ]}
              onChange={(side) => set({ side })}
              disabled={!canTrade}
            />
            <Segmented
              label="Entry"
              value={ticket.entryType}
              options={[
                { value: 'MARKET', label: 'Market' },
                { value: 'LIMIT', label: 'Limit' },
              ]}
              onChange={(entryType) => set({ entryType })}
              disabled={!canTrade}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <FormField label="Entry price">
              <Input
                inputMode="decimal"
                value={ticket.entryType === 'LIMIT' ? ticket.entryPrice : ''}
                onChange={(e) => set({ entryPrice: e.target.value })}
                placeholder={ticket.entryType === 'LIMIT' ? '0.00' : 'At market'}
                disabled={!canTrade || ticket.entryType === 'MARKET'}
              />
            </FormField>
            <FormField label="Stop loss">
              <Input
                inputMode="decimal"
                value={ticket.stopPrice}
                onChange={(e) => set({ stopPrice: e.target.value })}
                placeholder="0.00"
                disabled={!canTrade}
              />
            </FormField>
            <FormField label="Target">
              <Input
                inputMode="decimal"
                value={ticket.targetPrice}
                onChange={(e) => set({ targetPrice: e.target.value })}
                placeholder="0.00"
                disabled={!canTrade}
              />
            </FormField>
            <FormField label="Quantity">
              <Input
                inputMode="numeric"
                value={ticket.quantity}
                onChange={(e) => set({ quantity: e.target.value })}
                placeholder={decision?.quantity ? `Auto: ${decision.quantity}` : 'Auto'}
                disabled={!canTrade}
              />
            </FormField>
          </div>
          <FormField
            label="Why this trade?"
            hint="Your setup in a sentence. Reviewed in your journal."
          >
            <Input
              value={ticket.reason}
              onChange={(e) => set({ reason: e.target.value })}
              maxLength={500}
              placeholder="Breakout above yesterday's high on volume"
              disabled={!canTrade}
            />
          </FormField>

          <CheckPreview
            body={body}
            blocked={ready ? null : `Log in to ${brokerName(broker)} to see the checks on its live price and your funds.`}
            decision={decision}
            loading={body !== null && (!settled || preview.isFetching)}
            error={settled && preview.isError ? errorMessage(preview.error) : null}
            ratio={ratio}
          />

          <div className="flex flex-wrap items-center justify-end gap-3">
            {decision && !decision.approved ? (
              <span className="text-xs text-fg-muted">
                Sending it records a rejected plan in your journal.
              </span>
            ) : null}
            <Button
              type="submit"
              variant={ticket.side === 'LONG' ? 'buy' : 'sell'}
              disabled={!canTrade || !ready || body === null}
              loading={submit.isPending}
            >
              {ticket.side === 'LONG' ? 'Place buy plan' : 'Place sell plan'}
              {broker === PAPER ? '' : ` at ${brokerName(broker)}`}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; className?: string }[];
  onChange: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-fg-muted">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex h-9 rounded-md border border-border p-0.5"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded px-3 text-xs font-medium disabled:opacity-50',
              option.value === value
                ? (option.className ?? 'bg-accent text-accent-fg')
                : 'text-fg-muted hover:text-fg',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function CheckPreview({
  body,
  blocked,
  decision,
  loading,
  error,
  ratio,
}: {
  body: PlanBody | null;
  /** Why nothing can be checked now (a live broker without today's login), or null. */
  blocked: string | null;
  decision: Decision | undefined;
  loading: boolean;
  error: string | null;
  ratio: number | null;
}) {
  if (body === null) {
    return (
      <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-sm text-fg-subtle">
        Fill in the instrument, stop and target to see the checks.
      </p>
    );
  }
  if (blocked) {
    return (
      <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-sm text-fg-subtle">
        {blocked}
      </p>
    );
  }
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!decision) return <Skeleton className="h-40" />;

  return (
    <div
      className={cn(
        'grid gap-3 rounded-md border p-3',
        loading && 'opacity-60',
        decision.approved ? 'border-up/40' : 'border-down/40',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <Badge tone={decision.approved ? 'up' : 'down'}>
          {decision.approved
            ? 'All checks pass'
            : `${decision.checks.filter((c) => !c.passed).length} check(s) fail`}
        </Badge>
        <Stat label="Quantity" value={decision.quantity > 0 ? String(decision.quantity) : '—'} />
        <Stat label="Entry" value={formatPrice(decision.entryPrice)} />
        <Stat label="Risk" value={formatInr(decision.riskAmount)} />
        <Stat
          label="Position"
          value={decision.entryPrice ? formatInr(decision.entryPrice * decision.quantity) : '—'}
        />
        <Stat label="Reward : risk" value={ratio === null ? '—' : `${ratio.toFixed(2)} : 1`} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {byLayer(decision.checks).map((group) => (
          <div key={group.layer}>
            <p className="mb-1 text-[11px] font-medium tracking-wide text-fg-subtle uppercase">
              {group.label}
            </p>
            <ul className="grid gap-1 text-xs">
              {group.checks.map((check) => (
                <li key={check.code} className="flex gap-1.5">
                  {check.passed ? (
                    <CheckIcon className="mt-px size-3.5 shrink-0 text-up" aria-label="passed" />
                  ) : (
                    <X className="mt-px size-3.5 shrink-0 text-down" aria-label="failed" />
                  )}
                  <span className={check.passed ? 'text-fg-muted' : 'text-fg'}>
                    {check.message}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span className="grid">
      <span className="text-[11px] text-fg-subtle">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </span>
  );
}

// ------------------------------------------------------------------ plans

const VIEWS: { view: PlanList; label: string }[] = [
  { view: 'OPEN', label: 'Open' },
  { view: 'TODAY', label: 'Today' },
  { view: 'RECENT', label: 'Recent' },
];

function Plans({ canTrade }: { canTrade: boolean }) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<PlanList>('OPEN');
  const plans = useQuery({
    queryKey: KEYS.plans(view),
    queryFn: ({ signal }) => bff<PlanView[]>(`trading/plans?view=${view}`, { signal }),
    refetchInterval: 15_000,
  });

  const act = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'exit' | 'cancel' }) =>
      bff<PlanView>(`trading/plans/${id}/${action}`, { method: 'POST' }),
    onSuccess: async (plan, { action }) => {
      if (action === 'exit') {
        if (plan.status === 'CLOSED') {
          toast.success(
            `${plan.instrument} closed at ${formatPrice(plan.exitPrice)}: ${formatPnl(plan.realizedPnl)}.`,
          );
        } else {
          toast(`${plan.instrument}: exit in progress. Stop and target are cancelled first.`);
        }
      } else if (plan.status === 'CANCELLED') {
        toast.success(`${plan.instrument} plan cancelled.`);
      } else {
        toast(`${plan.instrument}: cancel sent; waiting for the broker to confirm.`);
      }
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>Plans</CardTitle>
        <div role="tablist" className="inline-flex rounded-md border border-border p-0.5">
          {VIEWS.map((v) => (
            <button
              key={v.view}
              type="button"
              role="tab"
              aria-selected={v.view === view}
              onClick={() => setView(v.view)}
              className={cn(
                'rounded px-3 py-1 text-xs',
                v.view === view
                  ? 'bg-surface-2 font-medium text-fg'
                  : 'text-fg-muted hover:text-fg',
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {plans.isError ? <Alert tone="error">{errorMessage(plans.error)}</Alert> : null}
        {plans.isPending ? <Skeleton className="h-32" /> : null}
        {plans.data && plans.data.length === 0 ? (
          <p className="text-sm text-fg-muted">
            {view === 'OPEN' ? 'No open positions or waiting orders.' : 'No plans yet.'}
          </p>
        ) : null}
        <ul className="grid gap-2">
          {plans.data?.map((plan) => (
            <PlanRow
              key={plan.id}
              plan={plan}
              canTrade={canTrade}
              busy={act.isPending && act.variables?.id === plan.id}
              onAction={(action) => act.mutate({ id: plan.id, action })}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function statusTone(plan: PlanView): 'up' | 'down' | 'warn' | 'accent' | 'neutral' {
  switch (plan.status) {
    case 'OPEN':
      return 'accent';
    case 'PENDING_ENTRY':
      return 'warn';
    case 'REJECTED':
    case 'FAILED':
      return 'down';
    case 'CLOSED':
      return (plan.realizedPnl ?? 0) >= 0 ? 'up' : 'down';
    default:
      return 'neutral';
  }
}

function PlanRow({
  plan,
  canTrade,
  busy,
  onAction,
}: {
  plan: PlanView;
  canTrade: boolean;
  busy: boolean;
  onAction: (action: 'exit' | 'cancel') => void;
}) {
  const [open, setOpen] = useState(false);
  const failed = plan.checks.filter((c) => !c.passed);
  const note = planNote(plan);
  return (
    <li className="rounded-md border border-border">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 text-sm">
        <span
          className={cn(
            'w-12 text-xs font-semibold',
            plan.side === 'LONG' ? 'text-up' : 'text-down',
          )}
        >
          {plan.side === 'LONG' ? 'BUY' : 'SELL'}
        </span>
        <span className="min-w-28 font-medium">
          {plan.instrument}
          {plan.brokerCode === PAPER ? null : (
            <Badge tone="neutral" className="ml-2">
              {brokerName(plan.brokerCode)}
            </Badge>
          )}
        </span>
        <span className="text-xs text-fg-muted tabular-nums">
          {plan.quantity} @{' '}
          {plan.entryFillPrice !== null
            ? formatPrice(plan.entryFillPrice)
            : plan.entryType === 'LIMIT'
              ? `≤ ${formatPrice(plan.entryPrice)}`
              : 'market'}
          {' · SL '}
          {formatPrice(plan.stopPrice)}
          {' · T '}
          {formatPrice(plan.targetPrice)}
        </span>
        <Badge tone={statusTone(plan)}>
          {STATUS_LABEL[plan.status]}
          {plan.exitReason ? ` · ${EXIT_REASON_LABEL[plan.exitReason]}` : ''}
        </Badge>
        {plan.realizedPnl !== null ? (
          <span
            className={cn(
              'font-medium tabular-nums',
              plan.realizedPnl >= 0 ? 'text-up' : 'text-down',
            )}
          >
            {formatPnl(plan.realizedPnl)}
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-2">
          <span className="text-xs text-fg-subtle">{formatTime(plan.createdAt)}</span>
          {canTrade && plan.status === 'OPEN' ? (
            <Button
              size="sm"
              variant="secondary"
              loading={busy}
              disabled={plan.exitRequested}
              onClick={() => onAction('exit')}
            >
              {plan.exitRequested ? 'Exiting…' : 'Exit at market'}
            </Button>
          ) : null}
          {canTrade && plan.status === 'PENDING_ENTRY' ? (
            <Button
              size="sm"
              variant="secondary"
              loading={busy}
              disabled={plan.orders.some((o) => o.role === 'ENTRY' && o.cancelRequested)}
              onClick={() => onAction('cancel')}
            >
              Cancel
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? 'Hide' : 'Details'}
          </Button>
        </span>
      </div>
      {note ? (
        <p
          className={cn(
            'border-t border-border px-3 py-1.5 text-xs',
            plan.status === 'FAILED' ? 'text-down' : 'text-warn',
          )}
          role="status"
        >
          {note}
        </p>
      ) : null}
      {open ? (
        <div className="grid gap-3 border-t border-border px-3 py-3 text-xs">
          <p>
            <span className="text-fg-subtle">Reason: </span>
            {plan.reason || '—'}
          </p>
          {failed.length > 0 ? (
            <ul className="grid gap-1">
              {failed.map((c) => (
                <li key={c.code} className="flex gap-1.5">
                  <X className="mt-px size-3.5 shrink-0 text-down" aria-hidden />
                  {c.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-fg-muted">
              Risk {formatInr(plan.riskAmount)} · passed all {plan.checks.length} checks
            </p>
          )}
          {plan.orders.length > 0 ? <PlanOrders orders={plan.orders} /> : null}
          <PlanJournal planId={plan.id} />
          <JournalCheckLine planId={plan.id} />
        </div>
      ) : null}
    </li>
  );
}

const EVENT_LABEL: Record<string, string> = {
  PLAN_ACCEPTED: 'Plan accepted',
  PLAN_REJECTED: 'Plan rejected',
  PLAN_CANCELLED: 'Plan cancelled',
  PLAN_FAILED: 'Plan failed',
  ORDER_PLACED: 'Order placed',
  ORDER_CREATED: 'Order created',
  ORDER_ACCEPTED: 'Accepted by broker',
  ORDER_UNKNOWN: 'No answer from broker',
  ORDER_FILLED: 'Order filled',
  ORDER_CANCELLED: 'Order cancelled',
  ORDER_REJECTED: 'Order rejected',
  ORDER_MISSING: 'Order never arrived',
  ORDER_REPLACED: 'Order placed again',
  CANCEL_REQUESTED: 'Cancel asked for',
  EXIT_REQUESTED: 'Exit asked for',
  POSITION_OPENED: 'Position opened',
  POSITION_CLOSED: 'Position closed',
  STOP_REJECTED: 'Stop refused',
  STOP_CANCELLED: 'Stop cancelled by broker',
  TARGET_REJECTED: 'Target refused',
  EXIT_FAILED: 'Exit failed',
  LOOKUP_FAILED: 'Broker could not be asked',
  UPDATE_REFUSED: 'Broker update refused',
  ENTRY_FILLED_LATE: 'Entry filled late',
  EXTRA_FILL: 'Unexpected fill',
};

/** Alerts: something a person should look at. */
const ALERTS = new Set([
  'STOP_REJECTED',
  'STOP_CANCELLED',
  'TARGET_REJECTED',
  'EXIT_FAILED',
  'LOOKUP_FAILED',
  'UPDATE_REFUSED',
  'ENTRY_FILLED_LATE',
  'EXTRA_FILL',
]);

function PlanOrders({ orders }: { orders: PlanView['orders'] }) {
  return (
    <table className="w-full text-left tabular-nums">
      <thead className="text-fg-subtle">
        <tr>
          <th className="py-1 font-normal">Order</th>
          <th className="py-1 font-normal">Price</th>
          <th className="py-1 font-normal">Status</th>
          <th className="py-1 font-normal">Tag · broker id</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id} className="border-t border-border align-top">
            <td className="py-1">
              {o.role} {o.side} {o.quantity} {o.type === 'SL_M' ? 'SL-M' : o.type}
            </td>
            <td className="py-1">
              {o.fillPrice !== null
                ? formatPrice(o.fillPrice)
                : formatPrice(o.triggerPrice ?? o.limitPrice)}
            </td>
            <td className="py-1">
              <span className={cn(isUnsettled(o) && 'text-warn', o.status === 'REJECTED' && 'text-down')}>
                {ORDER_STATUS_LABEL[o.status]}
                {o.cancelRequested && (o.status === 'OPEN' || isUnsettled(o)) ? ' · cancelling' : ''}
              </span>
              {o.statusMessage ? <span className="block text-fg-muted">{o.statusMessage}</span> : null}
            </td>
            <td className="py-1 font-mono text-[11px] text-fg-muted">
              {o.tag} · {o.brokerOrderId ?? '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Rebuilds the plan from its journal alone and says whether it matches. */
function JournalCheckLine({ planId }: { planId: number }) {
  const check = useQuery({
    queryKey: KEYS.journalCheck(planId),
    queryFn: ({ signal }) =>
      bff<JournalCheck>(`trading/plans/${planId}/journal-check`, { signal }),
    enabled: false,
  });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="ghost" loading={check.isFetching} onClick={() => void check.refetch()}>
        Verify journal
      </Button>
      {check.isError ? <span className="text-down">{errorMessage(check.error)}</span> : null}
      {check.data ? (
        check.data.consistent ? (
          <span className="text-up">The journal rebuilds this plan exactly.</span>
        ) : (
          <span className="text-down">
            Journal and records differ: {check.data.differences.join('; ')}
          </span>
        )
      ) : null}
    </div>
  );
}

function PlanJournal({ planId }: { planId: number }) {
  const events = useQuery({
    queryKey: KEYS.events(planId),
    queryFn: ({ signal }) => bff<EventView[]>(`trading/plans/${planId}/events`, { signal }),
  });
  if (events.isError) return <Alert tone="error">{errorMessage(events.error)}</Alert>;
  if (!events.data) return <Skeleton className="h-16" />;
  return (
    <ol className="grid gap-1 border-l border-border pl-3">
      {events.data.map((event) => (
        <li key={event.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
          <span className="text-fg-subtle tabular-nums">{formatTime(event.at)}</span>
          <span>
            <span className={cn('font-medium', ALERTS.has(event.type) && 'text-down')}>
              {EVENT_LABEL[event.type] ?? event.type}
            </span>
            {event.detail ? <span className="text-fg-muted"> · {event.detail}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

// ------------------------------------------------------------------ side panels

/**
 * Limits and the account at the broker. A live broker is asked only while today's login is
 * live: its funds are read from the broker on every call.
 */
function useStatus(broker: string = PAPER, enabled = true) {
  return useQuery({
    queryKey: KEYS.status(broker),
    queryFn: ({ signal }) =>
      bff<StatusView>(`trading/status?broker=${encodeURIComponent(broker)}`, { signal }),
    refetchInterval: 15_000,
    enabled,
    retry: (failures, error) => !needsLogin(error) && failures < 2,
  });
}

function KillSwitchPanel({ canTrade }: { canTrade: boolean }) {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: KEYS.killSwitch,
    queryFn: ({ signal }) => bff<KillSwitchView>('trading/kill-switch', { signal }),
    refetchInterval: 15_000,
  });
  const view: KillSwitchView | undefined = status.data;
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const change = useMutation({
    mutationFn: (on: boolean) =>
      on
        ? bff<KillSwitchView>('trading/kill-switch', {
            method: 'POST',
            body: { reason: reason.trim() || null },
          })
        : bff<KillSwitchView>('trading/kill-switch', { method: 'DELETE' }),
    onSuccess: async (next) => {
      setConfirming(false);
      setReason('');
      const state = killSwitchState(next);
      toast.success(
        state === 'on'
          ? 'Kill switch on: no new entries. Waiting entries were cancelled; open positions keep their stops.'
          : state === 'releasing'
            ? `Kill switch goes off ${formatDateTime(next.releaseAt ?? '')}, not today.`
            : 'Kill switch off.',
      );
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (!view) return status.isPending ? <Skeleton className="h-28" /> : null;
  const state = killSwitchState(view);
  return (
    <Card className={cn(state !== 'off' && 'border-down/60')}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          Kill switch
          <Badge tone={state === 'off' ? 'neutral' : 'down'}>
            {state === 'off' ? 'Off' : state === 'on' ? 'On' : 'On until tomorrow'}
          </Badge>
        </CardTitle>
        <CardDescription>
          Stops every new entry. Exits always work, and open positions keep their stops.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {view.platformOn ? (
          <Alert tone="error">
            An admin stopped trading for everyone
            {view.platformReason ? `: ${view.platformReason}` : '.'}
          </Alert>
        ) : null}
        {state !== 'off' ? (
          <p className="text-fg-muted">
            On since {view.engagedAt ? formatDateTime(view.engagedAt) : '—'}
            {view.reason ? <> · “{view.reason}”</> : null}
            {state === 'releasing' && view.releaseAt ? (
              <span className="block">Goes off {formatDateTime(view.releaseAt)}.</span>
            ) : null}
          </p>
        ) : null}
        {!canTrade ? null : state === 'off' ? (
          confirming ? (
            <div className="grid gap-2">
              <FormField label="Why? (optional)" hint="Shown back to you while it is on.">
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  placeholder="Three losses, stepping away"
                  autoFocus
                />
              </FormField>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  loading={change.isPending}
                  onClick={() => change.mutate(true)}
                >
                  Stop new entries
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  Keep trading
                </Button>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
              Turn on kill switch
            </Button>
          )
        ) : state === 'on' ? (
          <div className="grid gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              loading={change.isPending}
              onClick={() => change.mutate(false)}
            >
              Release
            </Button>
            <p className="text-xs text-fg-subtle">
              With pre-commitment on, a release takes effect from tomorrow.
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function DisciplinePanel({ broker, readiness }: { broker: string; readiness: BrokerReadiness }) {
  const ready = readiness === 'paper' || readiness === 'live';
  const status = useStatus(broker, ready);
  const d = ready ? status.data?.discipline : undefined;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Discipline today</CardTitle>
        <CardDescription>
          Limits from your trading rules, and what is left of them
          {broker === PAPER ? ' on paper.' : ` on your ${brokerName(broker)} funds.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!ready ? (
          <p className="text-sm text-fg-muted">
            Shown once you are logged in to {brokerName(broker)} today.
          </p>
        ) : null}
        {ready && status.isError ? <Alert tone="error">{errorMessage(status.error)}</Alert> : null}
        {!d ? (
          ready && status.isPending ? (
            <Skeleton className="h-48" />
          ) : null
        ) : (
          <>
            {d.halted.length > 0 ? (
              <Alert tone="error">
                <span className="grid gap-0.5">
                  <span className="font-medium">New entries are stopped</span>
                  {d.halted.map((reason) => (
                    <span key={reason}>{reason}</span>
                  ))}
                </span>
              </Alert>
            ) : d.cooldownUntil ? (
              <Alert tone="warn">
                Cooling off after a loss until {formatTime(d.cooldownUntil)}.
              </Alert>
            ) : null}
            <Budget
              label="Today's loss limit"
              limit={d.dailyLossLimit}
              remaining={d.dailyLossRemaining}
            />
            <Budget
              label="This week's loss limit"
              limit={d.weeklyLossLimit}
              remaining={d.weeklyLossRemaining}
            />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <Counter label="Risk per trade" value={formatInr(d.riskPerTrade)} />
              <Counter label="Deployable" value={formatInr(d.deployableCapital)} />
              <Counter
                label="Open positions"
                value={`${d.openPositions} / ${d.maxOpenPositions}`}
                warn={d.openPositions >= d.maxOpenPositions}
              />
              <Counter
                label="Entries today"
                value={`${d.entriesToday} / ${d.maxEntriesPerDay}`}
                warn={d.entriesToday >= d.maxEntriesPerDay}
              />
              <Counter
                label="Losses in a row"
                value={`${d.lossStreakToday} / ${d.lossStreakStop}`}
                warn={d.lossStreakToday >= d.lossStreakStop}
              />
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Budget({ label, limit, remaining }: { label: string; limit: number; remaining: number }) {
  const used = usedShare(limit, remaining);
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-fg-muted">{label}</span>
        <span className="text-xs tabular-nums">
          {formatInr(remaining)} left of {formatInr(limit)}
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface-2"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(used * 100)}
      >
        <div
          className={cn(
            'h-full rounded-full',
            used >= 1 ? 'bg-down' : used >= 0.7 ? 'bg-warn' : 'bg-accent',
          )}
          style={{ width: `${used * 100}%` }}
        />
      </div>
    </div>
  );
}

function Counter({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className={cn('font-medium tabular-nums', warn && 'text-down')}>{value}</dd>
    </div>
  );
}

function PricesPanel({ canTrade }: { canTrade: boolean }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const prices = useQuery({
    queryKey: KEYS.prices,
    queryFn: ({ signal }) => bff<Quote[]>('paper/prices', { signal }),
  });
  const update = useMutation({
    mutationFn: (items: { instrument: string; price: number }[]) =>
      bff<Quote[]>('paper/prices', { method: 'PUT', body: { prices: items } }),
    onSuccess: async () => {
      setText('');
      toast.success('Prices set. Orders that reached their price have filled.');
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parsePrices(text);
    if (!parsed.ok) return setProblem(`Cannot read “${parsed.line}”. Use EXCHANGE:SYMBOL price.`);
    if (parsed.prices.length === 0) return setProblem('Enter at least one price.');
    setProblem(null);
    update.mutate(parsed.prices);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Simulated prices</CardTitle>
        <CardDescription>
          Move a price to fill waiting orders or hit a stop or target. Live market data replaces
          this later.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {prices.data && prices.data.length > 0 ? (
          <ul className="grid gap-1 text-sm">
            {prices.data.map((q) => (
              <li key={q.instrument} className="flex justify-between gap-2">
                <button
                  type="button"
                  className="font-medium hover:text-accent"
                  onClick={() => setText(`${q.instrument} `)}
                  disabled={!canTrade}
                >
                  {q.instrument}
                </button>
                <span className="tabular-nums">
                  {formatPrice(q.lastPrice)}{' '}
                  <span className="text-xs text-fg-subtle">{formatTime(q.at)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : prices.data ? (
          <p className="text-sm text-fg-muted">No prices yet. Set one to start.</p>
        ) : null}
        {canTrade ? (
          <form onSubmit={onSubmit} className="grid gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              spellCheck={false}
              aria-label="New prices"
              aria-invalid={problem ? true : undefined}
              placeholder={'NSE:INFY 1500\nNSE:TCS 4000'}
              className="w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-xs outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-down"
            />
            {problem ? <p className="text-xs text-down">{problem}</p> : null}
            <Button type="submit" variant="secondary" size="sm" loading={update.isPending}>
              Set prices
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Funds free at a live broker now, as the discipline engine sees them. Read-only. */
function BrokerFundsPanel({ broker, readiness }: { broker: string; readiness: BrokerReadiness }) {
  const ready = readiness === 'live';
  const status = useStatus(broker, ready);
  const account = ready ? status.data?.account : undefined;
  const name = brokerName(broker);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{name} funds</CardTitle>
        <CardDescription>
          What {name} says is free to trade now. Your capital limits are worked out from this.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {!ready ? (
          <p className="text-sm text-fg-muted">Log in to {name} to see your funds.</p>
        ) : status.isError ? (
          <Alert tone="error">{errorMessage(status.error)}</Alert>
        ) : account ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <Counter label="Free to trade" value={formatInr(account.cash)} />
            <Counter
              label="Deployable"
              value={formatInr(status.data?.discipline.deployableCapital)}
            />
          </dl>
        ) : (
          <Skeleton className="h-16" />
        )}
        <p className="text-xs text-fg-subtle">
          Updated{' '}
          {ready && status.dataUpdatedAt
            ? formatDateTime(new Date(status.dataUpdatedAt).toISOString())
            : '—'}
        </p>
      </CardContent>
    </Card>
  );
}

function AccountPanel({ canTrade }: { canTrade: boolean }) {
  const queryClient = useQueryClient();
  const status = useStatus();
  const account = status.data?.account;
  const [amount, setAmount] = useState('1000000');
  const [confirming, setConfirming] = useState(false);
  const reset = useMutation({
    mutationFn: (startingCapital: number) =>
      bff('paper/account', { method: 'PUT', body: { startingCapital } }),
    onSuccess: async () => {
      setConfirming(false);
      toast.success('Paper account started again.');
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const value = Number(amount);
  const valid = /^\d{5,10}$/.test(amount.trim()) && value >= 10_000 && value <= 1_000_000_000;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Paper account</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {account ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <Counter label="Capital" value={formatInr(account.capital)} />
            <Counter label="Free cash" value={formatInr(account.cash)} />
            <Counter label="Started with" value={formatInr(account.startingCapital)} />
            <Counter
              label="Change"
              value={
                account.startingCapital === null
                  ? '—'
                  : formatPnl(account.capital - account.startingCapital)
              }
            />
          </dl>
        ) : status.isPending ? (
          <Skeleton className="h-16" />
        ) : null}
        {canTrade ? (
          <div className="grid gap-2 border-t border-border pt-3">
            <FormField
              label="Start again with"
              hint="Allowed only with no open plans. Your journal is kept."
            >
              <Input
                inputMode="numeric"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setConfirming(false);
                }}
                aria-invalid={!valid ? true : undefined}
              />
            </FormField>
            {confirming ? (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  loading={reset.isPending}
                  onClick={() => reset.mutate(value)}
                >
                  Reset to {formatInr(value)}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  Keep
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled={!valid}
                onClick={() => setConfirming(true)}
              >
                Reset account
              </Button>
            )}
          </div>
        ) : null}
        <p className="text-xs text-fg-subtle">
          Updated{' '}
          {status.dataUpdatedAt
            ? formatDateTime(new Date(status.dataUpdatedAt).toISOString())
            : '—'}
        </p>
      </CardContent>
    </Card>
  );
}
