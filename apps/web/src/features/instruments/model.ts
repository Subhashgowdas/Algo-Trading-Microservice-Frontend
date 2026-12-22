/**
 * The broker's instrument list (order-service /api/instruments): what the order ticket searches
 * to pick an instrument, and the steps its prices and quantities must keep to.
 */

export interface InstrumentView {
  /** EXCHANGE:SYMBOL, what a plan names. */
  instrument: string;
  exchange: string;
  symbol: string;
  name: string | null;
  /** EQ, FUT, CE, PE. */
  instrumentType: string;
  segment: string;
  expiry: string | null;
  strike: number | null;
  tickSize: number;
  lotSize: number;
}

export interface ListStatus {
  brokerCode: string;
  loadedAt: string | null;
  count: number;
  /** Loaded since the broker's latest list came out (08:30 IST). */
  fresh: boolean;
  loading: boolean;
  /** Why the last load failed (e.g. not logged in to Zerodha), or null. */
  problem: string | null;
}

export interface SearchResult {
  items: InstrumentView[];
  list: ListStatus;
}

const TYPE_LABEL: Record<string, string> = {
  EQ: 'Stock',
  FUT: 'Future',
  CE: 'Call',
  PE: 'Put',
};

export function typeLabel(type: string): string {
  return TYPE_LABEL[type] ?? type;
}

const DAY = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

/** "31 Dec 2026", from the list's yyyy-mm-dd. */
export function formatExpiry(date: string | null): string | null {
  if (!date) return null;
  const at = new Date(`${date}T00:00:00+05:30`);
  return Number.isNaN(at.getTime()) ? date : DAY.format(at);
}

/** The line under a result: "NSE · Stock", "NFO · Call 24000 · 31 Dec 2026 · Lot 75". */
export function describe(item: InstrumentView): string {
  const kind =
    item.strike !== null
      ? `${typeLabel(item.instrumentType)} ${item.strike}`
      : typeLabel(item.instrumentType);
  const parts = [item.exchange, kind];
  const expiry = formatExpiry(item.expiry);
  if (expiry) parts.push(expiry);
  if (item.lotSize > 1) parts.push(`Lot ${item.lotSize}`);
  return parts.join(' · ');
}

/** Whole steps of {@link step} from zero, compared in paise-like integers to dodge float error. */
function onStep(value: number, step: number): boolean {
  if (!(step > 0)) return true;
  const scale = 10_000;
  return Math.round(value * scale) % Math.round(step * scale) === 0;
}

/**
 * What the broker would refuse in a ticket for this instrument: prices off the tick, a quantity
 * not a whole number of lots. Empty when it all fits.
 */
export function stepProblems(
  item: Pick<InstrumentView, 'tickSize' | 'lotSize'>,
  prices: { label: string; value: number | undefined }[],
  quantity: number | undefined,
): string[] {
  const problems: string[] = [];
  for (const { label, value } of prices) {
    if (value !== undefined && !onStep(value, item.tickSize)) {
      problems.push(`${label} ${value} is not a multiple of the tick size ${item.tickSize}.`);
    }
  }
  if (quantity !== undefined && item.lotSize > 1 && quantity % item.lotSize !== 0) {
    problems.push(`Quantity must be a multiple of the lot size ${item.lotSize}.`);
  }
  return problems;
}

/** The status line under the results. */
export function listNote(status: ListStatus): string {
  if (status.loading) {
    return status.count > 0
      ? 'Loading today’s instrument list; results come from the previous list meanwhile.'
      : 'Loading the instrument list from Zerodha (takes a few seconds)…';
  }
  if (status.problem) return status.problem;
  if (status.count === 0) return 'The instrument list is not loaded yet.';
  const count = status.count.toLocaleString('en-IN');
  return status.fresh
    ? `${count} instruments in today’s list.`
    : `${count} instruments, from an older list: today’s loads on your next search.`;
}
