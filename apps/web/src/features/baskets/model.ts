import {
  type Decision,
  type PlanBody,
  type PlanStatus,
  type PlanView,
  formatPrice,
} from '@/features/paper-trading/model';

/**
 * Baskets (order-service /api/trading/baskets): saved sets of plans for one broker. Checking one
 * decides each item alone and prices those the engine would take together (Zerodha counts the
 * hedge benefit); placing goes item by item, each a plan under every rule, and stops at the
 * first one refused or failed.
 */

/** A basket item: a plan's ticket, without the broker (the basket's) or a key (given per placing). */
export type ItemBody = Omit<PlanBody, 'brokerCode' | 'clientKey'>;

export interface ItemView {
  id: number;
  position: number;
  request: ItemBody;
  planId: number | null;
  orderId: number | null;
  placedAt: string | null;
  /** The placed plan's status now; null when never placed. */
  planStatus: PlanStatus | null;
}

export interface BasketView {
  id: number;
  name: string;
  brokerCode: string;
  items: ItemView[];
  createdAt: string;
  updatedAt: string;
}

export type BasketBody = {
  name: string;
  brokerCode: string;
  items: { id: number | null; request: ItemBody }[];
};

export interface ItemCheck {
  itemId: number;
  decision: Decision | null;
  margin: number | null;
  errorCode: string | null;
  error: string | null;
}

export interface CheckView {
  asOf: string;
  items: ItemCheck[];
  separate: number | null;
  combined: number | null;
  benefit: number | null;
  available: number | null;
  enough: boolean | null;
  note: string | null;
}

export type Outcome = 'PLACED' | 'ALREADY_PLACED' | 'REFUSED' | 'FAILED' | 'NOT_SENT';

export interface ItemResult {
  itemId: number;
  outcome: Outcome;
  plan: PlanView | null;
  code: string | null;
  message: string | null;
}

export interface PlaceView {
  complete: boolean;
  results: ItemResult[];
}

/** As order-service allows. */
export const MAX_ITEMS = 20;
export const MAX_NAME = 60;

/** An item being edited: its id once saved. */
export interface Draft {
  id: number | null;
  request: ItemBody;
}

export function draftsOf(basket: Pick<BasketView, 'items'>): Draft[] {
  return basket.items.map((i) => ({ id: i.id, request: i.request }));
}

/**
 * Changes when what is saved changes, so the editor starts again from it. Not `updatedAt`: placing
 * moves that too, and the editor would lose what each item answered.
 */
export function savedKey(basket: Pick<BasketView, 'id' | 'name' | 'items'>): string {
  return JSON.stringify([basket.id, basket.name, draftsOf(basket)]);
}

/** The ticket's plan as a basket item. */
export function itemFromPlan(body: PlanBody): ItemBody {
  const { brokerCode: _broker, clientKey: _key, ...item } = body;
  return item;
}

export function bodyFor(name: string, brokerCode: string, drafts: Draft[]): BasketBody {
  return {
    name: name.trim(),
    brokerCode,
    items: drafts.map((d) => ({ id: d.id, request: d.request })),
  };
}

/** Whether the basket being edited differs from the one saved. */
export function isDirty(
  saved: Pick<BasketView, 'name' | 'items'>,
  name: string,
  drafts: Draft[],
): boolean {
  if (saved.name !== name.trim()) return true;
  return JSON.stringify(draftsOf(saved)) !== JSON.stringify(drafts);
}

/** The list with one item moved up (-1) or down (+1); unchanged at either end. */
export function moveDraft(drafts: Draft[], index: number, by: -1 | 1): Draft[] {
  const to = index + by;
  if (index < 0 || to < 0 || to >= drafts.length) return drafts;
  const next = [...drafts];
  const [moved] = next.splice(index, 1);
  next.splice(to, 0, moved as Draft);
  return next;
}

/** "Buy · limit 1,500 · stop 1,480 · target 1,550 · qty 10 · MIS" (qty "sized" when left to the engine). */
export function itemSummary(item: ItemBody): string {
  const parts = [
    item.side === 'LONG' ? 'Buy' : 'Sell',
    item.entryType === 'LIMIT' ? `limit ${formatPrice(item.entryPrice)}` : 'at market',
    `stop ${formatPrice(item.stopPrice)}`,
    `target ${formatPrice(item.targetPrice)}`,
    item.quantity ? `qty ${item.quantity}` : 'qty sized by the engine',
  ];
  if (item.product) parts.push(item.product);
  if (item.variety && item.variety !== 'REGULAR') parts.push(item.variety);
  return parts.join(' · ');
}

/** Its plan from an earlier placing is still waiting or open: placing again skips it. */
export function isLive(item: Pick<ItemView, 'planStatus'>): boolean {
  return item.planStatus === 'PENDING_ENTRY' || item.planStatus === 'OPEN';
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  PLACED: 'Placed',
  ALREADY_PLACED: 'Already placed',
  REFUSED: 'Refused',
  FAILED: 'Failed',
  NOT_SENT: 'Not sent',
};

export function outcomeTone(outcome: Outcome): 'up' | 'down' | 'neutral' {
  if (outcome === 'PLACED' || outcome === 'ALREADY_PLACED') return 'up';
  if (outcome === 'REFUSED' || outcome === 'FAILED') return 'down';
  return 'neutral';
}

/** "All 3 placed." / "2 of 3 placed; the rest was not sent." */
export function placeSummary(view: PlaceView): string {
  const total = view.results.length;
  const placed = view.results.filter(
    (r) => r.outcome === 'PLACED' || r.outcome === 'ALREADY_PLACED',
  ).length;
  if (view.complete) return total === 1 ? 'Placed.' : `All ${total} placed.`;
  return `${placed} of ${total} placed; it stopped at the first refused, and the rest was not sent.`;
}

/** Items the engine would take now, of those checked. */
export function takenCount(view: CheckView): number {
  return view.items.filter((c) => c.decision?.approved).length;
}
