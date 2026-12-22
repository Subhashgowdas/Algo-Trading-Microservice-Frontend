/**
 * The trading workspace: the index strip, the watchlists and their prices (order-service
 * /api/market and /api/watchlists).
 */
import type { InstrumentView } from '@/features/instruments/model';
import { type GttView, isLiveGtt } from '@/features/paper-trading/model';

export interface MarketQuote {
  instrument: string;
  /** Null: no price (no Zerodha login today and none on paper, or the broker does not know it). */
  lastPrice: number | null;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  source: 'ZERODHA' | 'PAPER' | null;
  at: string | null;
}

export interface MarketQuotes {
  quotes: MarketQuote[];
  /** Why live prices are missing, or null. */
  note: string | null;
  loginNeeded: boolean;
}

export interface IndexQuote {
  instrument: string;
  label: string;
  quote: MarketQuote | null;
}

export interface Indices {
  indices: IndexQuote[];
  note: string | null;
  loginNeeded: boolean;
}

export interface WatchlistView {
  number: number;
  instruments: string[];
}

export interface Watchlists {
  lists: WatchlistView[];
  maxPerList: number;
}

/** Prices are asked again this often while the page is open (order-service keeps them 2 s). */
export const PRICE_POLL_MS = 2_000;

/** Indices a watchlist may hold, as order-service's MarketNames lists them. Not traded. */
export const INDICES: { instrument: string; label: string }[] = [
  { instrument: 'NSE:NIFTY 50', label: 'NIFTY 50' },
  { instrument: 'NSE:NIFTY BANK', label: 'NIFTY BANK' },
  { instrument: 'BSE:SENSEX', label: 'SENSEX' },
  { instrument: 'NSE:NIFTY FIN SERVICE', label: 'FINNIFTY' },
  { instrument: 'NSE:NIFTY MID SELECT', label: 'MIDCPNIFTY' },
  { instrument: 'NSE:INDIA VIX', label: 'INDIA VIX' },
  { instrument: 'BSE:BANKEX', label: 'BANKEX' },
];

export function isIndex(instrument: string): boolean {
  return INDICES.some((i) => i.instrument === instrument);
}

/** Indices whose name holds every word typed ("nifty", "bank nifty", "vix"), as search results. */
export function matchIndices(query: string): InstrumentView[] {
  const words = query.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return INDICES.filter((i) => {
    const text = `${i.instrument} ${i.label}`;
    return words.every((w) => text.includes(w));
  }).map((i) => ({
    instrument: i.instrument,
    exchange: i.instrument.split(':')[0] ?? '',
    symbol: i.label,
    name: 'Index',
    instrumentType: 'INDEX',
    segment: 'INDICES',
    expiry: null,
    strike: null,
    tickSize: 0.05,
    lotSize: 1,
  }));
}

/** "INFY" and "NSE" from "NSE:INFY"; an index by its short label. */
/** The most recent finished GTTs shown under "Recent". */
export const RECENT_GTTS = 20;

/** Live GTTs (at the broker, or possibly so) first; then the last that fired, ended or were deleted. Newest first. */
export function splitGtts(gtts: GttView[]): { active: GttView[]; recent: GttView[] } {
  const newest = [...gtts].sort((a, b) => b.id - a.id);
  return {
    active: newest.filter(isLiveGtt),
    recent: newest.filter((g) => !isLiveGtt(g)).slice(0, RECENT_GTTS),
  };
}

export function splitName(instrument: string): { symbol: string; exchange: string } {
  const index = INDICES.find((i) => i.instrument === instrument);
  const [exchange = '', symbol = instrument] = instrument.split(':');
  return { symbol: index ? index.label : symbol, exchange };
}

const PRICE = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "25,728.55", or "—" without a price. */
export function formatQuotePrice(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : PRICE.format(value);
}

/** "+68.30 (+0.27%)" / "-12.05 (-0.80%)"; null when there is no change to show. */
export function formatChange(quote: Pick<MarketQuote, 'change' | 'changePercent'>): string | null {
  if (quote.change === null) return null;
  const sign = quote.change > 0 ? '+' : quote.change < 0 ? '-' : '';
  const abs = PRICE.format(Math.abs(quote.change));
  const pct =
    quote.changePercent === null ? '' : ` (${sign}${Math.abs(quote.changePercent).toFixed(2)}%)`;
  return `${sign}${abs}${pct}`;
}

export function changeTone(
  quote: Pick<MarketQuote, 'change'> | null | undefined,
): 'up' | 'down' | 'flat' {
  if (!quote || quote.change === null || quote.change === 0) return 'flat';
  return quote.change > 0 ? 'up' : 'down';
}

/** The list with one instrument moved up (-1) or down (+1); unchanged at either end. */
export function moved(list: string[], instrument: string, by: -1 | 1): string[] {
  const from = list.indexOf(instrument);
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(from, 1);
  next.splice(to, 0, instrument);
  return next;
}

/** The sections on the right of the workspace. */
export type Section = 'dashboard' | 'orders' | 'positions' | 'plans' | 'baskets' | 'gtts' | 'rules';

export const SECTIONS: { id: Section; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'orders', label: 'Orders' },
  { id: 'positions', label: 'Positions' },
  { id: 'plans', label: 'Plans' },
  { id: 'baskets', label: 'Baskets' },
  { id: 'gtts', label: 'GTT' },
  { id: 'rules', label: 'Trade rules' },
];
