import type { Product, Side } from '@/features/paper-trading/model';

/**
 * Positions and holdings (GET /api/trading/positions and /holdings). AlgoTrade's own positions are
 * its open plans: they can be exited or converted here. A live broker's own list is shown beside
 * them; what was made outside AlgoTrade is only shown, since every order here goes through a plan.
 */

/** How an open position is protected now: a GTT (lasts overnight), day orders, or nothing. */
export type Protection = 'GTT' | 'ORDERS' | 'NONE';

export interface OwnPosition {
  planId: number;
  brokerCode: string;
  instrument: string;
  side: Side;
  product: Product;
  quantity: number;
  entryPrice: number | null;
  /** Null: no price known. */
  lastPrice: number | null;
  /** Unrealised, at the last price. */
  pnl: number | null;
  stopPrice: number;
  targetPrice: number;
  protection: Protection;
  /** A conversion on its way (null: none). */
  convertTo: Product | null;
  exitRequested: boolean;
  /** The products it can be converted to now. */
  convertTargets: Product[];
  openedAt: string | null;
}

export interface BrokerPositionView {
  instrument: string;
  product: Product;
  /** Net: negative for a short. 0: opened and closed today. */
  quantity: number;
  averagePrice: number | null;
  lastPrice: number | null;
  pnl: number | null;
  overnight: boolean;
  /** An AlgoTrade plan is open in it. */
  managed: boolean;
}

export interface PositionsView {
  asOf: string;
  plans: OwnPosition[];
  broker: BrokerPositionView[];
  brokerError: string | null;
  priceError: string | null;
}

export interface Holding {
  instrument: string;
  quantity: number;
  /** Bought, not delivered yet (T+1). */
  t1Quantity: number;
  averagePrice: number | null;
  lastPrice: number | null;
  pnl: number | null;
  dayChangePercent: number | null;
}

export interface HoldingsView {
  asOf: string;
  holdings: Holding[];
  error: string | null;
}

/** Positions are asked again this often (order-service keeps the broker's 3 s). */
export const POSITIONS_POLL_MS = 3_000;

export const PROTECTION_LABEL: Record<Protection, string> = {
  GTT: 'GTT',
  ORDERS: 'Day orders',
  NONE: 'None',
};

/** The sum of the P&Ls that are known; null when none is. */
export function totalPnl(rows: { pnl: number | null }[]): number | null {
  const known = rows.filter((r) => r.pnl !== null);
  return known.length === 0 ? null : known.reduce((sum, r) => sum + (r.pnl ?? 0), 0);
}

export function pnlTone(pnl: number | null | undefined): 'up' | 'down' | 'flat' {
  if (pnl === null || pnl === undefined || pnl === 0) return 'flat';
  return pnl > 0 ? 'up' : 'down';
}

/** What converting to {@code to} means, for its button. */
export function convertLabel(to: Product): string {
  return to === 'MIS' ? 'Make intraday (MIS)' : `Hold overnight (${to})`;
}

/** What happens on converting, for the confirmation. */
export function convertNote(
  position: Pick<OwnPosition, 'product' | 'protection'>,
  to: Product,
): string {
  const off =
    position.protection === 'GTT'
      ? 'Its stop and target GTT is deleted'
      : position.protection === 'ORDERS'
        ? 'Its stop and target orders are cancelled'
        : 'Nothing protects it now';
  const back =
    to === 'MIS'
      ? 'placed again as day orders in MIS. AlgoTrade then closes it before the intraday square-off.'
      : `placed again in ${to}: a GTT where the broker has them, so they last overnight.`;
  return `${off} first; once the broker has converted it, they are ${back} The position is without a stop for those few seconds.`;
}

/** Why a position has no actions, or null when it has them. */
export function positionWait(
  position: Pick<OwnPosition, 'exitRequested' | 'convertTo'>,
): string | null {
  if (position.exitRequested) return 'Closing: stop and target first, then the exit at market.';
  if (position.convertTo) return `Converting to ${position.convertTo}…`;
  return null;
}

/** The broker's positions still open first (biggest first), then those closed today. */
export function sortBrokerPositions(rows: BrokerPositionView[]): BrokerPositionView[] {
  return [...rows].sort((a, b) => {
    const openA = a.quantity !== 0 ? 0 : 1;
    const openB = b.quantity !== 0 ? 0 : 1;
    if (openA !== openB) return openA - openB;
    return a.instrument.localeCompare(b.instrument);
  });
}

/** Signed quantity as the broker shows it: +10 long, −10 short. */
export function signedQuantity(side: Side, quantity: number): string {
  return side === 'LONG' ? `+${quantity}` : `−${quantity}`;
}

export function holdingValue(
  h: Pick<Holding, 'quantity' | 't1Quantity' | 'lastPrice'>,
): number | null {
  return h.lastPrice === null ? null : h.lastPrice * (h.quantity + h.t1Quantity);
}
