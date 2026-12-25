'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Skeleton } from '@algotrade/ui/skeleton';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { Fragment, useState } from 'react';

import { useNow } from '@/features/brokers/use-broker-accounts';
import { ALERTS, ChangeForm, EVENT_LABEL, KEYS } from '@/features/paper-trading/paper-trading';
import {
  type EventView,
  ORDER_STATUS_LABEL,
  PAPER,
  type PlanView,
  type Ticket,
  VALIDITY_LABEL,
  VARIETY_LABEL,
  brokerName,
  changeable,
  formatPrice,
} from '@/features/paper-trading/model';
import { splitName } from '@/features/workspace/model';
import { bff, errorMessage } from '@/lib/bff';
import { formatDateTime, formatTime } from '@/lib/format';

import {
  BOOK_FILTERS,
  type BookFilter,
  type BookOrder,
  ROLE_LABEL,
  TYPE_LABEL,
  countByFilter,
  dataAge,
  isLiveOrder,
  matches,
  orderActions,
  priceText,
  repeatTicket,
} from './model';

/**
 * Today's orders with their live status, filled quantity, average price and the broker's reason
 * for a rejection; older orders still live are kept on top of the day. Each order belongs to a
 * plan: change and cancel go through it, under the same rules, and a stop or target is never
 * cancelled on its own (exit the position instead). Details show the order's journal.
 */
export function OrderBook({
  canTrade,
  onRepeat,
}: {
  canTrade: boolean;
  onRepeat: (ticket: Partial<Ticket>) => void;
}) {
  const [filter, setFilter] = useState<BookFilter>('ALL');
  const now = useNow(1_000);
  const orders = useQuery({
    queryKey: KEYS.orders,
    queryFn: ({ signal }) => bff<BookOrder[]>('trading/orders', { signal }),
    refetchInterval: 3_000,
  });
  const all = orders.data ?? [];
  const counts = countByFilter(all);
  const shown = all.filter((o) => matches(o, filter));
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <CardTitle>Orders</CardTitle>
          {orders.dataUpdatedAt > 0 ? (
            <span
              className={cn(
                'text-xs',
                orders.isError || now - orders.dataUpdatedAt > 15_000
                  ? 'text-warn'
                  : 'text-fg-subtle',
              )}
              role="status"
            >
              {orders.isError ? 'Reconnecting… ' : ''}Updated {dataAge(orders.dataUpdatedAt, now)}
            </span>
          ) : null}
        </div>
        <div role="tablist" className="inline-flex rounded-md border border-border p-0.5">
          {BOOK_FILTERS.map((f) => (
            <button
              key={f.filter}
              type="button"
              role="tab"
              aria-selected={f.filter === filter}
              onClick={() => setFilter(f.filter)}
              className={cn(
                'rounded px-3 py-1 text-xs',
                f.filter === filter
                  ? 'bg-surface-2 font-medium text-fg'
                  : 'text-fg-muted hover:text-fg',
              )}
            >
              {f.label}
              <span className="ml-1 text-fg-subtle tabular-nums">{counts[f.filter]}</span>
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {orders.isError && !orders.data ? (
          <Alert tone="error">{errorMessage(orders.error)}</Alert>
        ) : null}
        {orders.isPending ? <Skeleton className="h-40" /> : null}
        {orders.data && shown.length === 0 ? (
          <p className="text-sm text-fg-muted">
            {all.length === 0 ? 'No orders today.' : 'No orders in this view.'}
          </p>
        ) : null}
        {shown.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-left text-sm tabular-nums">
              <thead className="text-xs text-fg-subtle">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-normal">Time</th>
                  <th className="py-2 pr-3 font-normal">Order</th>
                  <th className="py-2 pr-3 font-normal">Instrument</th>
                  <th className="py-2 pr-3 text-right font-normal">Qty</th>
                  <th className="py-2 pr-3 text-right font-normal">Price</th>
                  <th className="py-2 pr-3 text-right font-normal">Avg.</th>
                  <th className="py-2 pr-3 font-normal">Status</th>
                  <th className="py-2 font-normal">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((order) => (
                  <OrderRow key={order.id} order={order} canTrade={canTrade} onRepeat={onRepeat} />
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function statusTone(order: BookOrder): 'up' | 'down' | 'warn' | 'accent' | 'neutral' {
  switch (order.status) {
    case 'FILLED':
      return 'up';
    case 'REJECTED':
      return 'down';
    case 'OPEN':
      return 'accent';
    case 'PENDING_SEND':
    case 'UNKNOWN':
      return 'warn';
    default:
      return 'neutral';
  }
}

function OrderRow({
  order,
  canTrade,
  onRepeat,
}: {
  order: BookOrder;
  canTrade: boolean;
  onRepeat: (ticket: Partial<Ticket>) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<'details' | 'change' | null>(null);
  const can = orderActions(order);
  const name = splitName(order.instrument);
  const act = useMutation({
    mutationFn: (action: 'cancel' | 'exit') =>
      bff<PlanView>(`trading/plans/${order.planId}/${action}`, { method: 'POST' }),
    onSuccess: async (plan, action) => {
      if (action === 'exit')
        toast(
          plan.status === 'CLOSED'
            ? `${name.symbol} closed at ${formatPrice(plan.exitPrice)}.`
            : `${name.symbol}: exit in progress. Stop and target are cancelled first.`,
        );
      else if (plan.status === 'CANCELLED') toast.success(`${name.symbol} entry cancelled.`);
      else toast(`${name.symbol}: cancel sent; waiting for the broker to confirm.`);
      await queryClient.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const repeat = useMutation({
    mutationFn: () => bff<PlanView>(`trading/plans/${order.planId}`),
    onSuccess: (plan) => onRepeat(repeatTicket(plan)),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const toggle = (what: 'details' | 'change') => setOpen((o) => (o === what ? null : what));
  return (
    <Fragment>
      <tr className={cn('border-b border-border align-top', open && 'bg-surface/50')}>
        <td className="py-2 pr-3 text-xs text-fg-muted">{formatTime(order.createdAt)}</td>
        <td className="py-2 pr-3">
          <span className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'text-xs font-semibold',
                order.side === 'BUY' ? 'text-up' : 'text-down',
              )}
            >
              {order.side}
            </span>
            <span className="text-xs">{ROLE_LABEL[order.role]}</span>
            <span className="text-xs text-fg-subtle">
              {TYPE_LABEL[order.type]} · {order.product}
              {order.viaGtt ? ' · GTT' : ''}
            </span>
          </span>
        </td>
        <td className="py-2 pr-3">
          <span className="font-medium">{name.symbol}</span>{' '}
          <span className="text-xs text-fg-subtle">{name.exchange}</span>
          {order.brokerCode === PAPER ? null : (
            <Badge tone="neutral" className="ml-2">
              {brokerName(order.brokerCode)}
            </Badge>
          )}
        </td>
        <td className="py-2 pr-3 text-right">
          {order.filledQuantity} / {order.quantity}
        </td>
        <td className="py-2 pr-3 text-right">{priceText(order)}</td>
        <td className="py-2 pr-3 text-right">{formatPrice(order.averagePrice)}</td>
        <td className="py-2 pr-3">
          <Badge tone={statusTone(order)}>{ORDER_STATUS_LABEL[order.status]}</Badge>
          {order.cancelRequested && isLiveOrder(order) ? (
            <span className="ml-1.5 text-xs text-fg-subtle">cancelling</span>
          ) : null}
          {order.changePending ? (
            <span className="ml-1.5 text-xs text-fg-subtle">changing</span>
          ) : null}
          {order.status === 'REJECTED' && order.statusMessage ? (
            <p className="mt-1 max-w-64 text-xs text-down">{order.statusMessage}</p>
          ) : null}
        </td>
        <td className="py-2">
          <span className="flex justify-end gap-1">
            {canTrade && can.change ? (
              <Button
                size="sm"
                variant="ghost"
                aria-expanded={open === 'change'}
                disabled={open !== 'change' && can.wait !== null}
                title={can.wait ?? undefined}
                onClick={() => toggle('change')}
              >
                {open === 'change' ? 'Close' : 'Change'}
              </Button>
            ) : null}
            {canTrade && can.cancel ? (
              <Button
                size="sm"
                variant="secondary"
                loading={act.isPending && act.variables === 'cancel'}
                disabled={order.cancelRequested}
                onClick={() => act.mutate('cancel')}
              >
                Cancel
              </Button>
            ) : null}
            {canTrade && can.exit ? (
              <Button
                size="sm"
                variant="secondary"
                loading={act.isPending && act.variables === 'exit'}
                title="A stop or target is never cancelled on its own: the position is closed at market."
                onClick={() => act.mutate('exit')}
              >
                Exit
              </Button>
            ) : null}
            {canTrade && can.repeat ? (
              <Button
                size="sm"
                variant="ghost"
                loading={repeat.isPending}
                title="Open the ticket with this plan's prices and choices"
                onClick={() => repeat.mutate()}
              >
                Repeat
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={open === 'details'}
              onClick={() => toggle('details')}
            >
              {open === 'details' ? 'Hide' : 'Details'}
            </Button>
          </span>
        </td>
      </tr>
      {open ? (
        <tr className="border-b border-border">
          <td colSpan={8} className="p-0">
            {open === 'details' ? (
              <OrderDetail order={order} />
            ) : (
              <OrderChange order={order} onDone={() => setOpen(null)} />
            )}
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}

/** The plan's change form, for the plan this order belongs to. */
function OrderChange({ order, onDone }: { order: BookOrder; onDone: () => void }) {
  const plan = useQuery({
    queryKey: KEYS.plan(order.planId),
    queryFn: ({ signal }) => bff<PlanView>(`trading/plans/${order.planId}`, { signal }),
  });
  if (plan.isError) return <Alert tone="error">{errorMessage(plan.error)}</Alert>;
  if (!plan.data) return <Skeleton className="m-3 h-20" />;
  const can = changeable(plan.data);
  if (!can)
    return <p className="px-3 py-3 text-xs text-fg-muted">This plan can no longer change.</p>;
  return <ChangeForm plan={plan.data} can={can} onDone={onDone} />;
}

/** Every event of the order, and its ids to quote to the broker. */
function OrderDetail({ order }: { order: BookOrder }) {
  const events = useQuery({
    queryKey: KEYS.orderEvents(order.id),
    queryFn: ({ signal }) => bff<EventView[]>(`trading/orders/${order.id}/events`, { signal }),
    refetchInterval: isLiveOrder(order) ? 3_000 : false,
  });
  return (
    <div className="grid gap-3 px-3 py-3 text-xs sm:grid-cols-[16rem_minmax(0,1fr)]">
      <dl className="grid content-start gap-1.5">
        <Fact label="Broker order id" value={order.brokerOrderId} copy />
        <Fact label="Our tag" value={order.viaGtt ? null : order.tag} copy />
        <Fact
          label="Placed"
          value={`${VARIETY_LABEL[order.variety]} · ${VALIDITY_LABEL[order.validity]}${order.validityMinutes ? ` ${order.validityMinutes} min` : ''}`}
        />
        <Fact label="Created" value={formatDateTime(order.createdAt)} />
        {order.filledAt ? <Fact label="Filled" value={formatDateTime(order.filledAt)} /> : null}
        {order.brokerStatus ? <Fact label="Broker says" value={order.brokerStatus} /> : null}
        <Fact label="Plan" value={`#${order.planId}`} />
      </dl>
      <div>
        {events.isError ? <Alert tone="error">{errorMessage(events.error)}</Alert> : null}
        {events.data ? (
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
        ) : (
          <Skeleton className="h-16" />
        )}
      </div>
    </div>
  );
}

function Fact({
  label,
  value,
  copy = false,
}: {
  label: string;
  value: string | null;
  copy?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <dt className="w-28 shrink-0 text-fg-subtle">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1 font-mono">
        <span className="truncate">{value ?? '—'}</span>
        {copy && value ? (
          <button
            type="button"
            className="rounded p-0.5 text-fg-subtle hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Copy ${label.toLowerCase()}`}
            onClick={() => {
              void navigator.clipboard
                .writeText(value)
                .then(() => toast.success(`${label} copied.`));
            }}
          >
            <Copy className="size-3" aria-hidden />
          </button>
        ) : null}
      </dd>
    </div>
  );
}
