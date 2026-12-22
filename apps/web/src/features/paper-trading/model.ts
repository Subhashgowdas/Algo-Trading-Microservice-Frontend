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
export type ExitReason = 'STOP' | 'TARGET' | 'MANUAL' | 'NO_STOP' | 'SQUARE_OFF';
export type PlanList = 'OPEN' | 'TODAY' | 'RECENT';
/** CNC delivery, MIS intraday, NRML futures and options overnight, MTF margin trading. */
export type Product = 'CNC' | 'MIS' | 'NRML' | 'MTF';
/**
 * How an order is placed at the broker. A plan's entry is REGULAR, AMO, ICEBERG or GTT (Zerodha:
 * it waits at the broker, up to a year, until the price reaches the entry).
 */
export type Variety = 'REGULAR' | 'AMO' | 'CO' | 'ICEBERG' | 'AUCTION' | 'GTT';
export type Validity = 'DAY' | 'IOC' | 'TTL';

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
  type: 'MARKET' | 'LIMIT' | 'SL' | 'SL_M';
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
  /** Changes sent to the broker for this order; Kite allows {@link MAX_MODIFICATIONS}. */
  modifyCount: number;
  /** A change is on its way: the old price holds until the broker shows the new one. */
  changePending: boolean;
}

/** PENDING_SEND, UNKNOWN and ACTIVE are live: at the broker, or possibly so. */
export type GttState =
  'PENDING_SEND' | 'UNKNOWN' | 'ACTIVE' | 'TRIGGERED' | 'DELETED' | 'ENDED' | 'FAILED';

/**
 * A GTT of a plan at the broker: its entry (one trigger), or an open position's stop and target as
 * one two-leg GTT (PROTECT: when one fires, the other stops).
 */
export interface GttView {
  id: number;
  planId: number;
  brokerCode: string;
  instrument: string;
  role: 'ENTRY' | 'PROTECT';
  /** The side of the orders it places. */
  side: 'BUY' | 'SELL';
  quantity: number;
  product: Product;
  /** ENTRY: the entry; PROTECT: the stop. */
  triggerPrice: number;
  limitPrice: number;
  targetTrigger: number | null;
  targetLimit: number | null;
  lastPrice: number;
  state: GttState;
  brokerGttId: string | null;
  /** The broker's word: active, triggered, expired, ... */
  brokerStatus: string | null;
  message: string | null;
  firedLeg: 'ENTRY' | 'STOP' | 'TARGET' | null;
  deleteRequested: boolean;
  createdAt: string;
  updatedAt: string;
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
  /** The product of every order of the plan. */
  product: Product;
  /** How the entry was placed; stop, target and exit are always regular orders for the day. */
  entryVariety: Variety;
  entryValidity: Validity;
  entryValidityMinutes: number | null;
  icebergLegs: number | null;
  /** Its GTTs, oldest first (none at a broker without them). */
  gtts?: GttView[];
  /** A conversion of the position to this product is on its way (null: none). */
  convertTo?: Product | null;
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
  /** Under "More". Blank product: the broker's default for the exchange (Zerodha: CNC, F&O NRML). */
  product: Product | '';
  variety: Variety;
  validity: Validity;
  /** TTL only: minutes, 1 to 375. */
  validityMinutes: string;
  /** Iceberg only: legs, 2 to 50. */
  icebergLegs: string;
}

export const EMPTY_TICKET: Ticket = {
  instrument: '',
  side: 'LONG',
  entryType: 'MARKET',
  entryPrice: '',
  stopPrice: '',
  targetPrice: '',
  quantity: '',
  product: '',
  variety: 'REGULAR',
  validity: 'DAY',
  validityMinutes: '',
  icebergLegs: '',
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
  /** Left out: the broker's default (see {@link BrokerChoices.defaultProduct}). */
  product?: Product;
  /** Left out: REGULAR. */
  variety?: Variety;
  /** Left out: DAY. */
  validity?: Validity;
  validityMinutes?: number;
  icebergLegs?: number;
  /** One per ticket: sending the same ticket twice (a double click, a retry) places one plan. */
  clientKey?: string;
}

/** How many times Kite lets one order be changed. */
export const MAX_MODIFICATIONS = 25;

/** A change to a plan's prices; only the prices that change are sent. */
export type ChangeBody = {
  entryPrice?: number;
  stopPrice?: number;
  targetPrice?: number;
  clientKey: string;
};

/** Which prices a plan row may change now, and how many changes its orders have left. */
export interface Changeable {
  entry: boolean;
  stop: boolean;
  target: boolean;
  /** Fewest changes left on the orders a change would touch; null when none is at the broker yet. */
  left: number | null;
  /** Why the button is off for now (a change or a cancel on its way), or null. */
  wait: string | null;
}

/** What a plan may change: a waiting entry (its limit, stop, target) or an open position (stop, target). */
export function changeable(
  plan: Pick<PlanView, 'status' | 'entryType' | 'exitRequested' | 'orders'> &
    Partial<Pick<PlanView, 'gtts' | 'entryVariety' | 'convertTo'>>,
): Changeable | null {
  const roles: OrderView['role'][] =
    plan.status === 'PENDING_ENTRY' ? ['ENTRY'] : plan.status === 'OPEN' ? ['STOP', 'TARGET'] : [];
  if (roles.length === 0 || plan.exitRequested) return null;
  if (plan.convertTo)
    return {
      entry: false,
      stop: true,
      target: true,
      left: null,
      wait: `Being converted to ${plan.convertTo}: change the stop and target once that is done.`,
    };
  const gtt = gttFor(plan);
  if (gtt !== undefined) {
    // A GTT changes as a whole at the broker; the 25-change limit of an order does not apply.
    let wait: string | null = null;
    if (gtt === null)
      wait = 'The GTT has fired: its order is at the exchange. Exit instead if needed.';
    else if (gtt.deleteRequested) wait = 'The GTT is being deleted.';
    else if (gtt.state !== 'ACTIVE') wait = 'Placing the GTT at the broker first.';
    return {
      entry: plan.status === 'PENDING_ENTRY' && plan.entryType === 'LIMIT',
      stop: true,
      target: true,
      left: null,
      wait,
    };
  }
  const orders = plan.orders.filter((o) => roles.includes(o.role) && o.status === 'OPEN');
  const left = orders.length
    ? Math.max(0, Math.min(...orders.map((o) => MAX_MODIFICATIONS - o.modifyCount)))
    : null;
  let wait: string | null = null;
  if (plan.orders.some((o) => o.changePending)) wait = 'A change is on its way to the broker.';
  else if (plan.orders.some((o) => o.cancelRequested)) wait = 'A cancel is on its way.';
  else if (plan.orders.some((o) => roles.includes(o.role) && isUnsettled(o)))
    wait = 'Checking an order with the broker first.';
  else if (left === 0) wait = `The broker allows ${MAX_MODIFICATIONS} changes per order.`;
  return {
    entry: plan.status === 'PENDING_ENTRY' && plan.entryType === 'LIMIT',
    stop: true,
    target: true,
    left,
    wait,
  };
}

const LIVE_GTT: GttState[] = ['PENDING_SEND', 'UNKNOWN', 'ACTIVE'];

/** The GTT may still be at the broker. */
export function isLiveGtt(gtt: Pick<GttView, 'state'>): boolean {
  return LIVE_GTT.includes(gtt.state);
}

/**
 * The GTT that holds this plan's prices now: its entry GTT while it waits, its stop-and-target
 * GTT once open. Null: it has fired (its order is at the exchange). Undefined: the plan's prices
 * are held by orders, not a GTT.
 */
export function gttFor(
  plan: Pick<PlanView, 'status'> & Partial<Pick<PlanView, 'gtts' | 'entryVariety' | 'orders'>>,
): GttView | null | undefined {
  const gtts = plan.gtts ?? [];
  const role =
    plan.status === 'PENDING_ENTRY' ? 'ENTRY' : plan.status === 'OPEN' ? 'PROTECT' : null;
  if (role === null) return undefined;
  const live = gtts.find((g) => g.role === role && isLiveGtt(g));
  if (live) return live;
  const fired = gtts.some((g) => g.role === role && g.state === 'TRIGGERED');
  if (role === 'ENTRY') return plan.entryVariety === 'GTT' ? (fired ? null : undefined) : undefined;
  // Open: a fired GTT whose order is still at the exchange; else day orders hold the prices.
  const firedOrderLive =
    fired &&
    (plan.orders ?? []).some(
      (o) => (o.role === 'STOP' || o.role === 'TARGET') && o.status === 'OPEN',
    );
  return firedOrderLive ? null : undefined;
}

export const GTT_STATE_LABEL: Record<GttState, string> = {
  PENDING_SEND: 'Placing',
  UNKNOWN: 'Checking',
  ACTIVE: 'Active',
  TRIGGERED: 'Triggered',
  DELETED: 'Deleted',
  ENDED: 'Ended',
  FAILED: 'Not placed',
};

/** "Buy 10 when the price reaches 100" or "Stop 98 (limit 97) · Target 104", for a GTT row. */
export function gttSummary(
  gtt: Pick<
    GttView,
    'role' | 'side' | 'quantity' | 'triggerPrice' | 'limitPrice' | 'targetTrigger' | 'targetLimit'
  >,
): string {
  if (gtt.role === 'ENTRY') {
    const limit =
      gtt.limitPrice === gtt.triggerPrice ? '' : ` (limit ${formatPrice(gtt.limitPrice)})`;
    return `${gtt.side === 'BUY' ? 'Buy' : 'Sell'} ${gtt.quantity} when the price reaches ${formatPrice(gtt.triggerPrice)}${limit}`;
  }
  return `${gtt.side === 'BUY' ? 'Buy' : 'Sell'} ${gtt.quantity} at the stop ${formatPrice(gtt.triggerPrice)} (limit ${formatPrice(gtt.limitPrice)}) or the target ${formatPrice(gtt.targetTrigger)}`;
}

/** What the GTT is doing now, in a sentence, or null when nothing needs saying. */
export function gttNote(
  gtt: Pick<
    GttView,
    'state' | 'role' | 'firedLeg' | 'message' | 'brokerStatus' | 'deleteRequested'
  >,
): string | null {
  if (gtt.deleteRequested && isLiveGtt(gtt)) return 'Being deleted at the broker.';
  switch (gtt.state) {
    case 'PENDING_SEND':
      return 'Being placed at the broker.';
    case 'UNKNOWN':
      return 'No answer from the broker yet: looking for it, never placing it twice.';
    case 'TRIGGERED':
      return gtt.firedLeg === 'ENTRY'
        ? 'Fired: the entry order is at the exchange.'
        : `Fired at the ${gtt.firedLeg === 'TARGET' ? 'target' : 'stop'}.`;
    case 'ENDED':
      return `Ended at the broker${gtt.brokerStatus ? ` (${gtt.brokerStatus})` : ''}.`;
    case 'FAILED':
      return gtt.message ?? 'The broker did not take it.';
    default:
      return null;
  }
}

/**
 * The change to send from the form's text, keeping only the prices that differ from the plan;
 * or what is wrong with it.
 */
export function changeBody(
  plan: Pick<PlanView, 'entryPrice' | 'stopPrice' | 'targetPrice'>,
  can: Pick<Changeable, 'entry' | 'stop' | 'target'>,
  form: { entry: string; stop: string; target: string },
  clientKey: string,
): { ok: true; body: ChangeBody } | { ok: false; error: string } {
  const body: ChangeBody = { clientKey };
  const fields = [
    ['entry', 'entryPrice', 'Entry price', plan.entryPrice],
    ['stop', 'stopPrice', 'Stop loss', plan.stopPrice],
    ['target', 'targetPrice', 'Target', plan.targetPrice],
  ] as const;
  for (const [key, name, label, current] of fields) {
    if (!can[key]) continue;
    const text = form[key].trim();
    if (text === '') return { ok: false, error: `${label} is empty.` };
    const value = Number(text);
    if (!Number.isFinite(value) || value <= 0)
      return { ok: false, error: `${label} must be a price above 0.` };
    if (current === null || value !== current) body[name] = value;
  }
  if (
    body.entryPrice === undefined &&
    body.stopPrice === undefined &&
    body.targetPrice === undefined
  )
    return { ok: false, error: 'Nothing changed.' };
  return { ok: true, body };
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
  if (moreProblems(ticket).length > 0) return null;
  if (ticket.product !== '') body.product = ticket.product;
  if (ticket.variety !== 'REGULAR') body.variety = ticket.variety;
  if (ticket.variety === 'ICEBERG') body.icebergLegs = Number(ticket.icebergLegs.trim());
  if (ticket.validity !== 'DAY') body.validity = ticket.validity;
  if (ticket.validity === 'TTL') body.validityMinutes = Number(ticket.validityMinutes.trim());
  return body;
}

// ------------------------------------------------------------------ product, variety, validity

/** What a broker lets a plan's entry choose (GET /api/trading/brokers/{code}/choices). */
export interface BrokerChoices {
  brokerCode: string;
  /** Paper: the choices are recorded but change nothing. */
  simulated: boolean;
  products: Product[];
  /** The product used when none is chosen, by exchange (NSE, NFO, ...). */
  defaultProduct: Record<string, Product>;
  varieties: Variety[];
  validities: Validity[];
  note: string | null;
}

export const PRODUCT_LABEL: Record<Product, string> = {
  CNC: 'Delivery (CNC)',
  MIS: 'Intraday (MIS)',
  NRML: 'Overnight F&O (NRML)',
  MTF: 'Margin (MTF)',
};

export const VARIETY_LABEL: Record<Variety, string> = {
  REGULAR: 'Regular',
  AMO: 'After market (AMO)',
  CO: 'Cover (CO)',
  ICEBERG: 'Iceberg',
  AUCTION: 'Auction',
  GTT: 'GTT (good till triggered)',
};

export const VALIDITY_LABEL: Record<Validity, string> = {
  DAY: 'Day',
  IOC: 'Immediate or cancel (IOC)',
  TTL: 'Minutes (TTL)',
};

export const MAX_TTL_MINUTES = 375;
export const MIN_ICEBERG_LEGS = 2;
export const MAX_ICEBERG_LEGS = 50;

function whole(text: string): number | null {
  const t = text.trim();
  return /^\d{1,4}$/.test(t) ? Number(t) : null;
}

/** What is missing or out of range under "More"; empty when it can be sent. */
export function moreProblems(ticket: Ticket): string[] {
  const problems: string[] = [];
  if (ticket.variety === 'GTT') {
    if (ticket.entryType !== 'LIMIT')
      problems.push('A GTT entry waits for its price: choose Limit and give the entry price.');
    if (ticket.product === 'MIS')
      problems.push('A GTT can wait for days; intraday (MIS) must close the same day.');
    if (ticket.validity !== 'DAY')
      problems.push('A GTT’s order is valid for the day it fires: choose Day.');
  }
  if (ticket.validity === 'TTL') {
    const minutes = whole(ticket.validityMinutes);
    if (minutes === null || minutes < 1 || minutes > MAX_TTL_MINUTES)
      problems.push(`TTL needs its minutes, 1 to ${MAX_TTL_MINUTES}.`);
  }
  if (ticket.variety === 'ICEBERG') {
    const legs = whole(ticket.icebergLegs);
    if (legs === null || legs < MIN_ICEBERG_LEGS || legs > MAX_ICEBERG_LEGS)
      problems.push(`An iceberg needs ${MIN_ICEBERG_LEGS} to ${MAX_ICEBERG_LEGS} legs.`);
    else if (whole(ticket.quantity) !== null && Number(ticket.quantity) < legs)
      problems.push('An iceberg needs at least one unit per leg.');
  }
  return problems;
}

/** The product the broker uses for this instrument when none is chosen, or null when unknown. */
export function defaultProductFor(
  choices: BrokerChoices | undefined,
  instrument: string,
): Product | null {
  const exchange = normaliseInstrument(instrument).split(':')[0] ?? '';
  return choices?.defaultProduct[exchange] ?? null;
}

/** The ticket with every choice the broker does not offer put back to its default. */
export function fitChoices(ticket: Ticket, choices: BrokerChoices | undefined): Ticket {
  if (!choices) return ticket;
  const product =
    ticket.product !== '' && !choices.products.includes(ticket.product) ? '' : ticket.product;
  const variety = choices.varieties.includes(ticket.variety) ? ticket.variety : 'REGULAR';
  const validity = choices.validities.includes(ticket.validity) ? ticket.validity : 'DAY';
  if (product === ticket.product && variety === ticket.variety && validity === ticket.validity)
    return ticket;
  return { ...ticket, product, variety, validity };
}

/** "AMO · TTL 30 min": what differs from a regular order for the day, for the "More" button. */
export function moreSummary(ticket: Ticket): string | null {
  const parts: string[] = [];
  if (ticket.product !== '') parts.push(ticket.product);
  if (ticket.variety === 'GTT') parts.push('GTT');
  else if (ticket.variety === 'ICEBERG')
    parts.push(`Iceberg${ticket.icebergLegs.trim() ? ` ${ticket.icebergLegs.trim()} legs` : ''}`);
  else if (ticket.variety !== 'REGULAR') parts.push(ticket.variety);
  if (ticket.validity === 'TTL')
    parts.push(
      `TTL${ticket.validityMinutes.trim() ? ` ${ticket.validityMinutes.trim()} min` : ''}`,
    );
  else if (ticket.validity !== 'DAY') parts.push(ticket.validity);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** "CNC · AMO · TTL 30 min" for a plan row: the product, then what the entry did differently. */
export function entrySummary(
  plan: Pick<
    PlanView,
    'product' | 'entryVariety' | 'entryValidity' | 'entryValidityMinutes' | 'icebergLegs'
  >,
): string {
  const parts: string[] = [plan.product];
  if (plan.entryVariety === 'ICEBERG')
    parts.push(`Iceberg${plan.icebergLegs ? ` ${plan.icebergLegs} legs` : ''}`);
  else if (plan.entryVariety !== 'REGULAR') parts.push(plan.entryVariety);
  if (plan.entryValidity === 'TTL')
    parts.push(`TTL${plan.entryValidityMinutes ? ` ${plan.entryValidityMinutes} min` : ''}`);
  else if (plan.entryValidity !== 'DAY') parts.push(plan.entryValidity);
  return parts.join(' · ');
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
  SQUARE_OFF: 'closed before intraday square-off',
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
export function planNote(
  plan: Pick<PlanView, 'status' | 'exitRequested' | 'orders' | 'statusMessage'>,
): string | null {
  if (plan.status === 'FAILED') return plan.statusMessage ?? 'The entry did not reach the broker.';
  if (plan.orders.some(isUnsettled))
    return 'Checking an order with the broker: it is never sent twice.';
  if (plan.orders.some((o) => o.changePending))
    return 'A change is on its way: the old price holds until the broker shows the new one.';
  if (plan.status === 'OPEN' && plan.exitRequested)
    return 'Exit in progress: stop and target cancelled first.';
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
/** The admin has not set every trading rule for the trader's role yet: nothing can be judged. */
export const RULES_NOT_SET = 'RULES_NOT_SET';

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
