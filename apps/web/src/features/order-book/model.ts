import {
  type OrderStatus,
  type OrderView,
  type PlanStatus,
  type PlanView,
  type Product,
  type Side,
  type Ticket,
  type Validity,
  type Variety,
  formatPrice,
} from '@/features/paper-trading/model';

/**
 * The order book: today's orders and older ones still live, newest first
 * (GET /api/trading/orders). Every order belongs to a plan, so the actions on a row (change,
 * cancel, exit, repeat) go through its plan and the same discipline rules.
 */
export interface BookOrder {
  id: number;
  planId: number;
  brokerCode: string;
  instrument: string;
  role: OrderView['role'];
  side: 'BUY' | 'SELL';
  type: OrderView['type'];
  quantity: number;
  /** The whole quantity once filled, else 0 (a partial fill is raised as an alert). */
  filledQuantity: number;
  limitPrice: number | null;
  triggerPrice: number | null;
  averagePrice: number | null;
  status: OrderStatus;
  brokerStatus: string | null;
  statusMessage: string | null;
  tag: string;
  brokerOrderId: string | null;
  variety: Variety;
  product: Product;
  validity: Validity;
  validityMinutes: number | null;
  /** A GTT placed it when it fired: it has no tag at the broker. */
  viaGtt: boolean;
  cancelRequested: boolean;
  changePending: boolean;
  modifyCount: number;
  createdAt: string;
  sentAt: string | null;
  filledAt: string | null;
  updatedAt: string;
  planStatus: PlanStatus;
  planSide: Side;
  planExitRequested: boolean;
}

export type BookFilter = 'ALL' | 'OPEN' | 'FILLED' | 'CANCELLED' | 'REJECTED';

export const BOOK_FILTERS: { filter: BookFilter; label: string }[] = [
  { filter: 'ALL', label: 'All' },
  { filter: 'OPEN', label: 'Open' },
  { filter: 'FILLED', label: 'Executed' },
  { filter: 'CANCELLED', label: 'Cancelled' },
  { filter: 'REJECTED', label: 'Rejected' },
];

const LIVE: OrderStatus[] = ['PENDING_SEND', 'UNKNOWN', 'OPEN'];

/** Still at the broker, or possibly so. */
export function isLiveOrder(order: Pick<BookOrder, 'status'>): boolean {
  return LIVE.includes(order.status);
}

export function matches(order: Pick<BookOrder, 'status'>, filter: BookFilter): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'OPEN':
      return isLiveOrder(order);
    default:
      return order.status === filter;
  }
}

/** How many orders each filter shows, for the tabs. */
export function countByFilter(orders: Pick<BookOrder, 'status'>[]): Record<BookFilter, number> {
  const counts = { ALL: 0, OPEN: 0, FILLED: 0, CANCELLED: 0, REJECTED: 0 };
  for (const f of BOOK_FILTERS)
    counts[f.filter] = orders.filter((o) => matches(o, f.filter)).length;
  return counts;
}

export const ROLE_LABEL: Record<BookOrder['role'], string> = {
  ENTRY: 'Entry',
  STOP: 'Stop loss',
  TARGET: 'Target',
  EXIT: 'Exit',
};

export const TYPE_LABEL: Record<BookOrder['type'], string> = {
  MARKET: 'Market',
  LIMIT: 'Limit',
  SL: 'SL',
  SL_M: 'SL-M',
};

/** "1,500", "1,480 · trigger 1,481", "trigger 1,490" or "Market": the order's price as placed. */
export function priceText(order: Pick<BookOrder, 'type' | 'limitPrice' | 'triggerPrice'>): string {
  switch (order.type) {
    case 'MARKET':
      return 'Market';
    case 'LIMIT':
      return formatPrice(order.limitPrice);
    case 'SL':
      return `${formatPrice(order.limitPrice)} · trigger ${formatPrice(order.triggerPrice)}`;
    case 'SL_M':
      return `trigger ${formatPrice(order.triggerPrice)}`;
  }
}

/** What a row may do now; null actions are hidden, a reason explains a disabled one. */
export interface OrderActions {
  /** Change its price (through the plan). */
  change: boolean;
  /** Cancel a waiting entry (cancels the plan). */
  cancel: boolean;
  /** Close the position at market: a stop or target is never cancelled on its own. */
  exit: boolean;
  /** Open the ticket with the plan's choices again. */
  repeat: boolean;
  /** Why change or cancel is off for now, or null. */
  wait: string | null;
}

export function orderActions(
  order: Pick<
    BookOrder,
    | 'role'
    | 'status'
    | 'variety'
    | 'viaGtt'
    | 'cancelRequested'
    | 'changePending'
    | 'planStatus'
    | 'planExitRequested'
  >,
): OrderActions {
  const live = isLiveOrder(order);
  const protective = order.role === 'STOP' || order.role === 'TARGET';
  const forWaitingEntry = order.role === 'ENTRY' && order.planStatus === 'PENDING_ENTRY';
  const forOpenPosition = protective && order.planStatus === 'OPEN' && !order.planExitRequested;
  let wait: string | null = null;
  if (order.cancelRequested) wait = 'A cancel is on its way.';
  else if (order.changePending) wait = 'A change is on its way to the broker.';
  else if (order.status !== 'OPEN' && live) wait = 'Checking the order with the broker first.';
  else if (order.viaGtt) wait = 'A GTT placed it: it is at the exchange now.';
  else if (order.variety === 'ICEBERG')
    wait = 'An iceberg cannot be changed: cancel and plan again.';
  return {
    change: live && (forWaitingEntry || forOpenPosition),
    cancel: live && forWaitingEntry,
    exit: live && forOpenPosition,
    repeat: order.role === 'ENTRY',
    wait,
  };
}

/** The ticket again, as the plan was placed (the quantity is left for the engine to size). */
export function repeatTicket(
  plan: Pick<
    PlanView,
    | 'instrument'
    | 'side'
    | 'entryType'
    | 'entryPrice'
    | 'stopPrice'
    | 'targetPrice'
    | 'product'
    | 'entryVariety'
    | 'entryValidity'
    | 'entryValidityMinutes'
    | 'icebergLegs'
  >,
): Partial<Ticket> {
  return {
    instrument: plan.instrument,
    side: plan.side,
    entryType: plan.entryType,
    entryPrice: plan.entryPrice === null ? '' : String(plan.entryPrice),
    stopPrice: String(plan.stopPrice),
    targetPrice: String(plan.targetPrice),
    quantity: '',
    product: plan.product,
    variety: plan.entryVariety,
    validity: plan.entryValidity,
    validityMinutes: plan.entryValidityMinutes === null ? '' : String(plan.entryValidityMinutes),
    icebergLegs: plan.icebergLegs === null ? '' : String(plan.icebergLegs),
  };
}

/** "just now", "12 s ago", "3 min ago": how old the data on screen is. */
export function dataAge(updatedAt: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - updatedAt) / 1000));
  if (seconds < 3) return 'just now';
  if (seconds < 60) return `${seconds} s ago`;
  return `${Math.floor(seconds / 60)} min ago`;
}
