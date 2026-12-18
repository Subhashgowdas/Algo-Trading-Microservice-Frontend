import type { BrokerAccountView } from '@algotrade/api-client';

import { currentState, isLive } from '@/lib/broker-session';

/**
 * Trading: the shapes order-service returns for plans, checks and the discipline status
 * (see /api/trading in packages/api-client/openapi/order.json), and the pure helpers the screen
 * uses. Every plan passes the same discipline engine a live order will.
 */

export type Side = 'LONG' | 'SHORT';
export type EntryType = 'MARKET' | 'LIMIT';
export type Layer = 'SAFETY' | 'INSTRUMENT' | 'CAPITAL' | 'PLAN' | 'BEHAVIOUR';
export type PlanStatus = 'REJECTED' | 'PENDING_ENTRY' | 'OPEN' | 'CLOSED' | 'CANCELLED' | 'FAILED';
export type OrderStatus = 'PENDING_SEND' | 'UNKNOWN' | 'OPEN' | 'FILLED' | 'CANCELLED' | 'REJECTED';
export type ExitReason = 'STOP' | 'TARGET' | 'MANUAL' | 'NO_STOP';
export type PlanList = 'OPEN' | 'TODAY' | 'RECENT';

export interface Check {
  code: string;
  layer: Layer;
  passed: boolean;
  message: string;
}

export interface Decision {
  approved: boolean;
  quantity: number;
  entryPrice: number | null;
  riskAmount: number | null;
  checks: Check[];
}

export interface OrderView {
  id: number;
  role: 'ENTRY' | 'STOP' | 'TARGET' | 'EXIT';
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT' | 'SL_M';
  quantity: number;
  limitPrice: number | null;
  triggerPrice: number | null;
  status: OrderStatus;
  fillPrice: number | null;
  filledAt: string | null;
  /** Our tag on the order at the broker: how it is found again after a timeout or a restart. */
  tag: string;
  brokerOrderId: string | null;
  statusMessage: string | null;
  cancelRequested: boolean;
}

export interface PlanView {
  id: number;
  brokerCode: string;
  instrument: string;
  side: Side;
  entryType: EntryType;
  entryPrice: number | null;
  stopPrice: number;
  targetPrice: number;
  quantity: number;
  riskAmount: number | null;
  reason: string;
  status: PlanStatus;
  entryFillPrice: number | null;
  entryFilledAt: string | null;
  exitPrice: number | null;
  exitReason: ExitReason | null;
  closedAt: string | null;
  realizedPnl: number | null;
  createdAt: string;
  checks: Check[];
  orders: OrderView[];
  /** Why a plan FAILED (its entry never reached the broker or was refused). */
  statusMessage: string | null;
  /** An exit is under way: stop and target being cancelled, or the exit order out. */
  exitRequested: boolean;
}

export interface EventView {
  id: number;
  orderId: number | null;
  type: string;
  detail: string;
  at: string;
  planStatus: PlanStatus | null;
  orderStatus: OrderStatus | null;
  price: number | null;
}

export interface KillSwitchView {
  on: boolean;
  reason: string | null;
  engagedAt: string | null;
  /** Set while it is on but released: it goes off at this time (the next day). */
  releaseAt: string | null;
  platformOn: boolean;
  platformReason: string | null;
}

export interface JournalCheck {
  consistent: boolean;
  replayedStatus: PlanStatus | null;
  differences: string[];
}

export interface DisciplineStatus {
  deployableCapital: number;
  riskPerTrade: number;
  dailyLossLimit: number;
  dailyLossRemaining: number;
  weeklyLossLimit: number;
  weeklyLossRemaining: number;
  openPositions: number;
  maxOpenPositions: number;
  entriesToday: number;
  maxEntriesPerDay: number;
  lossStreakToday: number;
  lossStreakStop: number;
  cooldownUntil: string | null;
  halted: string[];
}

export interface StatusView {
  discipline: DisciplineStatus;
  /**
   * The account at the broker asked for. Paper: what it started with, free cash and capital.
   * A live broker: startingCapital is null and cash and capital are the funds free there now.
   */
  account: { startingCapital: number | null; cash: number; capital: number };
  killSwitch: KillSwitchView;
}

export interface Quote {
  instrument: string;
  lastPrice: number;
  at: string;
}

/** What the plan ticket holds while the trader types: text, as the inputs give it. */
export interface Ticket {
  instrument: string;
  side: Side;
  entryType: EntryType;
  entryPrice: string;
  stopPrice: string;
  targetPrice: string;
  /** Blank: the engine sizes the position to the tightest limit. */
  quantity: string;
  reason: string;
}

export const EMPTY_TICKET: Ticket = {
  instrument: '',
  side: 'LONG',
  entryType: 'MARKET',
  entryPrice: '',
  stopPrice: '',
  targetPrice: '',
  quantity: '',
  reason: '',
};

export interface PlanBody {
  /** PAPER or a live broker that is switched on (GET /api/trading/brokers). */
  brokerCode: string;
  instrument: string;
  side: Side;
  entryType: EntryType;
  entryPrice?: number;
  stopPrice: number;
  targetPrice: number;
  quantity?: number;
  reason: string;
  /** One per ticket: sending the same ticket twice (a double click, a retry) places one plan. */
  clientKey?: string;
}

/** A fresh idempotency key for a ticket: 8-64 of [A-Za-z0-9_-], as order-service accepts. */
export function newClientKey(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replaceAll('-', '')
      : Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `t-${random}`;
}

/** Same rule as order-service's Instruments.normalize: EXCHANGE:SYMBOL, upper case. */
const INSTRUMENT = /^[A-Z]{2,6}:[A-Z0-9&_.-]{1,40}$/;

export function normaliseInstrument(text: string): string {
  return text.trim().toUpperCase();
}

function price(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/**
 * The request body for a ticket, or null while it is not complete enough to ask the engine.
 * Rules the engine judges (stop on the right side, reward to risk, ...) are left to it, so the
 * trader sees the same reason the server gives.
 */
export function toBody(ticket: Ticket, brokerCode: string = PAPER): PlanBody | null {
  const instrument = normaliseInstrument(ticket.instrument);
  const stop = price(ticket.stopPrice);
  const target = price(ticket.targetPrice);
  if (!INSTRUMENT.test(instrument) || stop === null || target === null) return null;
  const body: PlanBody = {
    brokerCode,
    instrument,
    side: ticket.side,
    entryType: ticket.entryType,
    stopPrice: stop,
    targetPrice: target,
    reason: ticket.reason.trim(),
  };
  if (ticket.entryType === 'LIMIT') {
    const entry = price(ticket.entryPrice);
    if (entry === null) return null;
    body.entryPrice = entry;
  }
  const qty = ticket.quantity.trim();
  if (qty !== '') {
    if (!/^\d{1,8}$/.test(qty) || Number(qty) < 1) return null;
    body.quantity = Number(qty);
  }
  return body;
}

/** Reward per unit of risk, from the entry the engine priced (null when it cannot be told). */
export function rewardToRisk(
  side: Side,
  entry: number | null,
  stop: number,
  target: number,
): number | null {
  if (entry === null) return null;
  const risk = side === 'LONG' ? entry - stop : stop - entry;
  const reward = side === 'LONG' ? target - entry : entry - target;
  if (risk <= 0 || reward <= 0) return null;
  return reward / risk;
}

export const LAYERS: { layer: Layer; label: string }[] = [
  { layer: 'SAFETY', label: 'Safety' },
  { layer: 'INSTRUMENT', label: 'Instrument' },
  { layer: 'CAPITAL', label: 'Capital' },
  { layer: 'PLAN', label: 'Plan' },
  { layer: 'BEHAVIOUR', label: 'Behaviour' },
];

/** Checks grouped by layer, in the engine's order; empty layers are left out. */
export function byLayer(checks: Check[]): { layer: Layer; label: string; checks: Check[] }[] {
  return LAYERS.map((l) => ({ ...l, checks: checks.filter((c) => c.layer === l.layer) })).filter(
    (g) => g.checks.length > 0,
  );
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const plain = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** ₹1,00,000 style. */
export function formatInr(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? '—' : inr.format(value);
}

export function formatPrice(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? '—' : plain.format(value);
}

/** +₹1,200 / −₹800, for profit and loss. */
export function formatPnl(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (value === 0) return inr.format(0);
  return (value > 0 ? '+' : '−') + inr.format(Math.abs(value));
}

export const STATUS_LABEL: Record<PlanStatus, string> = {
  REJECTED: 'Rejected',
  PENDING_ENTRY: 'Waiting for entry',
  OPEN: 'Open',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
  FAILED: 'Failed',
};

export const EXIT_REASON_LABEL: Record<ExitReason, string> = {
  STOP: 'stop hit',
  TARGET: 'target hit',
  MANUAL: 'exited',
  NO_STOP: 'closed: stop lost',
};

/** How an order stands, in words; the unsettled states say we are still asking the broker. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_SEND: 'Sending',
  UNKNOWN: 'Checking with broker',
  OPEN: 'Open',
  FILLED: 'Filled',
  CANCELLED: 'Cancelled',
  REJECTED: 'Rejected',
};

/** An order whose fate is not yet known: never sent again, looked up by its tag instead. */
export function isUnsettled(order: Pick<OrderView, 'status'>): boolean {
  return order.status === 'PENDING_SEND' || order.status === 'UNKNOWN';
}

/** The line a plan row shows under its badge while something is in flight, or null. */
export function planNote(plan: Pick<PlanView, 'status' | 'exitRequested' | 'orders' | 'statusMessage'>): string | null {
  if (plan.status === 'FAILED') return plan.statusMessage ?? 'The entry did not reach the broker.';
  if (plan.orders.some(isUnsettled)) return 'Checking an order with the broker: it is never sent twice.';
  if (plan.status === 'OPEN' && plan.exitRequested) return 'Exit in progress: stop and target cancelled first.';
  return null;
}

/** Off; on; or on but released, going off at {@link KillSwitchView.releaseAt}. */
export function killSwitchState(view: KillSwitchView): 'off' | 'on' | 'releasing' {
  if (!view.on) return 'off';
  return view.releaseAt ? 'releasing' : 'on';
}

/** Share of a budget that is used, 0..1, for the status bars. */
export function usedShare(limit: number, remaining: number): number {
  if (!(limit > 0)) return 0;
  return Math.min(1, Math.max(0, (limit - remaining) / limit));
}

/**
 * Parses the price-setter text: one "EXCHANGE:SYMBOL price" per line (or comma-separated).
 * Returns the items, or the first line it could not read.
 */
export function parsePrices(
  text: string,
): { ok: true; prices: { instrument: string; price: number }[] } | { ok: false; line: string } {
  const prices: { instrument: string; price: number }[] = [];
  for (const raw of text.split(/[\n,]/)) {
    const line = raw.trim();
    if (line === '') continue;
    const [name, value, ...rest] = line.split(/\s+/);
    const instrument = normaliseInstrument(name ?? '');
    const p = price(value ?? '');
    if (rest.length > 0 || !INSTRUMENT.test(instrument) || p === null) return { ok: false, line };
    prices.push({ instrument, price: p });
  }
  return { ok: true, prices };
}

// ------------------------------------------------------------------ brokers

/** The simulated broker: no real money, prices set by hand. */
export const PAPER = 'PAPER';

/** Errors order-service gives for a live broker, by code. */
export const BROKER_LOGIN_REQUIRED = 'BROKER_LOGIN_REQUIRED';
export const BROKER_DATA_UNAVAILABLE = 'BROKER_DATA_UNAVAILABLE';

const BROKER_NAME: Record<string, string> = { PAPER: 'Paper', ZERODHA: 'Zerodha', FYERS: 'Fyers' };

/** Paper, Zerodha, ... (an unknown code is shown as it is). */
export function brokerName(code: string): string {
  return BROKER_NAME[code] ?? code;
}

/**
 * Whether plans can go to this broker now:
 * - paper: always;
 * - live: today's broker session is live;
 * - login: the broker is set up but today's login has not happened (or has ended);
 * - setup: the broker is not added yet (its API key and secret are saved when it is).
 */
export type BrokerReadiness = 'paper' | 'live' | 'login' | 'setup';

export function brokerReadiness(
  brokerCode: string,
  accounts: BrokerAccountView[] | undefined,
  now: number,
): BrokerReadiness {
  if (brokerCode === PAPER) return 'paper';
  const account = accounts?.find((a) => a.brokerCode === brokerCode);
  if (!account) return 'setup';
  return isLive(currentState(account, now)) ? 'live' : 'login';
}

/** The brokers the picker offers: what order-service has switched on, PAPER always first. */
export function brokerChoices(fromServer: string[] | undefined): string[] {
  const live = (fromServer ?? []).filter((code) => code !== PAPER);
  return [PAPER, ...new Set(live)];
}
