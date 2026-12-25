'use client';

import { useQuery } from '@tanstack/react-query';

import { bff } from '@/lib/bff';

import { type Indices, type MarketQuotes, PRICE_POLL_MS, type Watchlists } from './model';

export const MARKET_KEYS = {
  indices: ['market', 'indices'] as const,
  quotes: (instruments: string[]) => ['market', 'quotes', instruments.join('|')] as const,
  watchlists: ['watchlists'] as const,
};

/** NIFTY 50, NIFTY BANK, SENSEX: every 2 s while the page is in front (not in a hidden tab). */
export function useIndices() {
  return useQuery({
    queryKey: MARKET_KEYS.indices,
    queryFn: ({ signal }) => bff<Indices>('market/indices', { signal }),
    refetchInterval: PRICE_POLL_MS,
    placeholderData: (previous) => previous,
    retry: false,
  });
}

/** Prices of the instruments on the open watchlist, in one request, every 2 s. */
export function useQuotes(instruments: string[]) {
  return useQuery({
    queryKey: MARKET_KEYS.quotes(instruments),
    queryFn: ({ signal }) =>
      bff<MarketQuotes>(
        `market/quotes?${instruments.map((i) => `i=${encodeURIComponent(i)}`).join('&')}`,
        { signal },
      ),
    enabled: instruments.length > 0,
    refetchInterval: PRICE_POLL_MS,
    placeholderData: (previous) => previous,
    retry: false,
  });
}

export function useWatchlists() {
  return useQuery({
    queryKey: MARKET_KEYS.watchlists,
    queryFn: ({ signal }) => bff<Watchlists>('watchlists', { signal }),
    staleTime: 60_000,
  });
}
