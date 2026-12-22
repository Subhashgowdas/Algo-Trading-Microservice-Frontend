'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Skeleton } from '@algotrade/ui/skeleton';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';

import { useNow } from '@/features/brokers/use-broker-accounts';
import { dataAge } from '@/features/order-book/model';
import { KEYS } from '@/features/paper-trading/paper-trading';
import {
  PRODUCT_LABEL,
  type PlanView,
  type Product,
  brokerName,
  formatPnl,
  formatPrice,
} from '@/features/paper-trading/model';
import { splitName } from '@/features/workspace/model';
import { bff, errorMessage } from '@/lib/bff';

import {
  type HoldingsView,
  type OwnPosition,
  POSITIONS_POLL_MS,
  PROTECTION_LABEL,
  type PositionsView,
  convertLabel,
  convertNote,
  holdingValue,
  pnlTone,
  positionWait,
  signedQuantity,
  sortBrokerPositions,
  totalPnl,
} from './model';

const TONE = { up: 'text-up', down: 'text-down', flat: 'text-fg-muted' } as const;

/**
 * Open positions and, at a live broker, the demat holdings. AlgoTrade's positions are its open
 * plans, valued at the last price: each can be exited, or converted between intraday (MIS) and the
 * product it is held overnight in, with its stop and target moved along. The broker's own list is
 * shown beside them, positions made outside AlgoTrade included (those are only shown: every order
 * here goes through a plan and its discipline checks).
 */
export function Positions({ canTrade, broker }: { canTrade: boolean; broker: string }) {
  const live = broker !== 'PAPER';
  const now = useNow(1_000);
  const positions = useQuery({
    queryKey: [...KEYS.all, 'positions', broker],
    queryFn: ({ signal }) =>
      bff<PositionsView>(`trading/positions?broker=${encodeURIComponent(broker)}`, { signal }),
    refetchInterval: POSITIONS_POLL_MS,
  });
  const view = positions.data;
  const total = view ? totalPnl(view.plans) : null;
  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <div className="flex items-baseline gap-3">
              <CardTitle>Positions</CardTitle>
              {positions.dataUpdatedAt > 0 ? (
                <span
                  role="status"
                  className={cn(
                    'text-xs',
                    positions.isError || now - positions.dataUpdatedAt > 15_000
                      ? 'text-warn'
                      : 'text-fg-subtle',
                  )}
                >
                  {positions.isError ? 'Reconnecting… ' : ''}Updated{' '}
                  {dataAge(positions.dataUpdatedAt, now)}
                </span>
              ) : null}
            </div>
            <CardDescription>
              Open positions placed through AlgoTrade
              {live ? ` at ${brokerName(broker)}` : ' on paper'}, valued at the last price.
            </CardDescription>
          </div>
          {total !== null ? (
            <div className="text-right">
              <div className="text-xs text-fg-subtle">Unrealised P&amp;L</div>
              <div className={cn('text-lg font-medium tabular-nums', TONE[pnlTone(total)])}>
                {formatPnl(total)}
              </div>
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid gap-3">
          {positions.isError && !view ? (
            <Alert tone="error">{errorMessage(positions.error)}</Alert>
          ) : null}
          {view?.priceError ? (
            <Alert tone="warn">Last prices could not be read: {view.priceError}</Alert>
          ) : null}
          {positions.isPending ? <Skeleton className="h-32" /> : null}
          {view && view.plans.length === 0 ? (
            <p className="text-sm text-fg-muted">No open position.</p>
          ) : null}
          {view && view.plans.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] text-left text-sm tabular-nums">
                <thead className="text-xs text-fg-subtle">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-normal">Instrument</th>
                    <th className="py-2 pr-3 font-normal">Product</th>
                    <th className="py-2 pr-3 text-right font-normal">Qty</th>
                    <th className="py-2 pr-3 text-right font-normal">Avg.</th>
                    <th className="py-2 pr-3 text-right font-normal">LTP</th>
                    <th className="py-2 pr-3 text-right font-normal">P&amp;L</th>
                    <th className="py-2 pr-3 font-normal">Stop / target</th>
                    <th className="py-2 font-normal">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.plans.map((p) => (
                    <PositionRow key={p.planId} position={p} canTrade={canTrade} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </CardContent>
      </Card>
      {live && view ? <BrokerPositions view={view} broker={broker} /> : null}
      {live ? <Holdings broker={broker} /> : null}
    </div>
  );
}

function PositionRow({ position, canTrade }: { position: OwnPosition; canTrade: boolean }) {
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<Product | null>(null);
  const name = splitName(position.instrument);
  const wait = positionWait(position);
  const done = async () => {
    setConfirm(null);
    await queryClient.invalidateQueries({ queryKey: KEYS.all });
  };
  const exit = useMutation({
    mutationFn: () => bff<PlanView>(`trading/plans/${position.planId}/exit`, { method: 'POST' }),
    onSuccess: async (plan) => {
      toast(
        plan.status === 'CLOSED'
          ? `${name.symbol} closed at ${formatPrice(plan.exitPrice)}.`
          : `${name.symbol}: exit in progress. Stop and target are cancelled first.`,
      );
      await done();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const convert = useMutation({
    mutationFn: (product: Product) =>
      bff<PlanView>(`trading/plans/${position.planId}/convert`, {
        method: 'POST',
        body: { product },
      }),
    onSuccess: async (plan, product) => {
      if (plan.product === product && !plan.convertTo)
        toast.success(`${name.symbol} is ${PRODUCT_LABEL[product]} now.`);
      else if (plan.convertTo)
        toast(`${name.symbol}: converting to ${product}. Stop and target come off first.`);
      else toast.error(`${name.symbol} was not converted: see its journal.`);
      await done();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Fragment>
      <tr className="border-b border-border/60 align-top">
        <td className="py-2 pr-3">
          <div className="font-medium">{name.symbol}</div>
          <div className="text-xs text-fg-subtle">
            {name.exchange} · {position.side === 'LONG' ? 'Long' : 'Short'}
          </div>
        </td>
        <td className="py-2 pr-3">
          <Badge tone={position.product === 'MIS' ? 'warn' : 'neutral'}>{position.product}</Badge>
          {position.convertTo ? (
            <span className="ml-1 text-xs text-fg-muted">→ {position.convertTo}</span>
          ) : null}
        </td>
        <td className="py-2 pr-3 text-right">{signedQuantity(position.side, position.quantity)}</td>
        <td className="py-2 pr-3 text-right">{formatPrice(position.entryPrice)}</td>
        <td className="py-2 pr-3 text-right">{formatPrice(position.lastPrice)}</td>
        <td className={cn('py-2 pr-3 text-right', TONE[pnlTone(position.pnl)])}>
          {formatPnl(position.pnl)}
        </td>
        <td className="py-2 pr-3">
          <div>
            {formatPrice(position.stopPrice)} / {formatPrice(position.targetPrice)}
          </div>
          <div
            className={cn(
              'text-xs',
              position.protection === 'NONE' && !wait ? 'text-down' : 'text-fg-subtle',
            )}
          >
            {PROTECTION_LABEL[position.protection]}
          </div>
        </td>
        <td className="py-2">
          {wait ? (
            <span className="text-xs text-fg-muted">{wait}</span>
          ) : canTrade ? (
            <div className="flex flex-wrap justify-end gap-1.5">
              {position.convertTargets.map((to) => (
                <Button
                  key={to}
                  size="sm"
                  variant="secondary"
                  aria-expanded={confirm === to}
                  onClick={() => setConfirm((c) => (c === to ? null : to))}
                >
                  {convertLabel(to)}
                </Button>
              ))}
              <Button
                size="sm"
                variant="secondary"
                loading={exit.isPending}
                onClick={() => exit.mutate()}
              >
                Exit
              </Button>
            </div>
          ) : null}
        </td>
      </tr>
      {confirm ? (
        <tr className="border-b border-border/60 bg-surface/40">
          <td colSpan={8} className="px-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-2xl text-sm text-fg-muted">
                <span className="font-medium text-fg">
                  Convert {name.symbol} to {PRODUCT_LABEL[confirm]}?
                </span>{' '}
                {convertNote(position, confirm)}
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                  Keep {position.product}
                </Button>
                <Button
                  size="sm"
                  loading={convert.isPending}
                  onClick={() => convert.mutate(confirm)}
                >
                  Convert
                </Button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}

function BrokerPositions({ view, broker }: { view: PositionsView; broker: string }) {
  const rows = sortBrokerPositions(view.broker);
  const outside = rows.some((r) => !r.managed && r.quantity !== 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>At {brokerName(broker)}</CardTitle>
        <CardDescription>
          The day&apos;s positions as {brokerName(broker)} shows them, wherever they were placed.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {view.brokerError ? <Alert tone="warn">{view.brokerError}</Alert> : null}
        {outside ? (
          <Alert tone="info">
            Positions marked “Outside” were not placed through AlgoTrade, so they have no plan, stop
            or target here. Manage them on {brokerName(broker)}&apos;s site.
          </Alert>
        ) : null}
        {!view.brokerError && rows.length === 0 ? (
          <p className="text-sm text-fg-muted">No positions today.</p>
        ) : null}
        {rows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm tabular-nums">
              <thead className="text-xs text-fg-subtle">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-normal">Instrument</th>
                  <th className="py-2 pr-3 font-normal">Product</th>
                  <th className="py-2 pr-3 text-right font-normal">Qty</th>
                  <th className="py-2 pr-3 text-right font-normal">Avg.</th>
                  <th className="py-2 pr-3 text-right font-normal">LTP</th>
                  <th className="py-2 pr-3 text-right font-normal">P&amp;L</th>
                  <th className="py-2 font-normal">
                    <span className="sr-only">Source</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const name = splitName(r.instrument);
                  return (
                    <tr
                      key={`${r.instrument}|${r.product}`}
                      className={cn(
                        'border-b border-border/60',
                        r.quantity === 0 && 'text-fg-subtle',
                      )}
                    >
                      <td className="py-2 pr-3">
                        <span className="font-medium">{name.symbol}</span>{' '}
                        <span className="text-xs text-fg-subtle">{name.exchange}</span>
                      </td>
                      <td className="py-2 pr-3">
                        {r.product}
                        {r.overnight ? (
                          <span className="ml-1 text-xs text-fg-subtle">carried</span>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {r.quantity > 0
                          ? `+${r.quantity}`
                          : r.quantity < 0
                            ? `−${-r.quantity}`
                            : '0'}
                      </td>
                      <td className="py-2 pr-3 text-right">{formatPrice(r.averagePrice)}</td>
                      <td className="py-2 pr-3 text-right">{formatPrice(r.lastPrice)}</td>
                      <td className={cn('py-2 pr-3 text-right', TONE[pnlTone(r.pnl)])}>
                        {formatPnl(r.pnl)}
                      </td>
                      <td className="py-2 text-right">
                        {r.quantity === 0 ? (
                          <span className="text-xs">Closed</span>
                        ) : r.managed ? (
                          <Badge tone="accent">AlgoTrade</Badge>
                        ) : (
                          <Badge>Outside</Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Holdings({ broker }: { broker: string }) {
  const holdings = useQuery({
    queryKey: [...KEYS.all, 'holdings', broker],
    queryFn: ({ signal }) =>
      bff<HoldingsView>(`trading/holdings?broker=${encodeURIComponent(broker)}`, { signal }),
    refetchInterval: 30_000,
  });
  const view = holdings.data;
  const total = view ? totalPnl(view.holdings) : null;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <CardTitle>Holdings</CardTitle>
          <CardDescription>
            Shares in your demat account at {brokerName(broker)}, with those bought and awaiting
            delivery (T1).
          </CardDescription>
        </div>
        {total !== null ? (
          <div className="text-right">
            <div className="text-xs text-fg-subtle">Total P&amp;L</div>
            <div className={cn('text-lg font-medium tabular-nums', TONE[pnlTone(total)])}>
              {formatPnl(total)}
            </div>
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-3">
        {holdings.isError ? <Alert tone="error">{errorMessage(holdings.error)}</Alert> : null}
        {view?.error ? <Alert tone="warn">{view.error}</Alert> : null}
        {holdings.isPending ? <Skeleton className="h-24" /> : null}
        {view && !view.error && view.holdings.length === 0 ? (
          <p className="text-sm text-fg-muted">No holdings.</p>
        ) : null}
        {view && view.holdings.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm tabular-nums">
              <thead className="text-xs text-fg-subtle">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-normal">Instrument</th>
                  <th className="py-2 pr-3 text-right font-normal">Qty</th>
                  <th className="py-2 pr-3 text-right font-normal">Avg.</th>
                  <th className="py-2 pr-3 text-right font-normal">LTP</th>
                  <th className="py-2 pr-3 text-right font-normal">Value</th>
                  <th className="py-2 pr-3 text-right font-normal">P&amp;L</th>
                  <th className="py-2 text-right font-normal">Day</th>
                </tr>
              </thead>
              <tbody>
                {view.holdings.map((h) => {
                  const name = splitName(h.instrument);
                  return (
                    <tr key={h.instrument} className="border-b border-border/60">
                      <td className="py-2 pr-3">
                        <span className="font-medium">{name.symbol}</span>{' '}
                        <span className="text-xs text-fg-subtle">{name.exchange}</span>
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {h.quantity}
                        {h.t1Quantity > 0 ? (
                          <span className="ml-1 text-xs text-fg-subtle">+{h.t1Quantity} T1</span>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3 text-right">{formatPrice(h.averagePrice)}</td>
                      <td className="py-2 pr-3 text-right">{formatPrice(h.lastPrice)}</td>
                      <td className="py-2 pr-3 text-right">{formatPrice(holdingValue(h))}</td>
                      <td className={cn('py-2 pr-3 text-right', TONE[pnlTone(h.pnl)])}>
                        {formatPnl(h.pnl)}
                      </td>
                      <td className={cn('py-2 text-right', TONE[pnlTone(h.dayChangePercent)])}>
                        {h.dayChangePercent === null
                          ? '—'
                          : `${h.dayChangePercent > 0 ? '+' : ''}${h.dayChangePercent.toFixed(2)}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
