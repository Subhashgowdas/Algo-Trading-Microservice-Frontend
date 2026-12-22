'use client';

import { cn } from '@algotrade/ui/cn';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { InstrumentPicker } from '@/features/instruments/instrument-picker';
import type { Side } from '@/features/paper-trading/model';
import { bff, errorMessage } from '@/lib/bff';

import {
  type MarketQuote,
  type Watchlists,
  changeTone,
  formatChange,
  formatQuotePrice,
  isIndex,
  matchIndices,
  moved,
  splitName,
} from './model';
import { MARKET_KEYS, useQuotes, useWatchlists } from './use-market';

const SEARCH_ID = 'watchlist-search';
const TONE = { up: 'text-up', down: 'text-down', flat: 'text-fg' } as const;

/**
 * The left column: search to add, the open list with live prices, and tabs 1 to 5. Hovering a
 * row shows Buy and Sell (they open the ticket for that instrument), move and remove.
 * Ctrl+K (⌘K) jumps to the search.
 */
export function Watchlist({
  canTrade,
  selected,
  onSelect,
  onTrade,
}: {
  canTrade: boolean;
  selected: string | null;
  onSelect: (instrument: string) => void;
  onTrade: (instrument: string, side: Side) => void;
}) {
  const queryClient = useQueryClient();
  const [number, setNumber] = useState(1);
  const [text, setText] = useState('');
  const lists = useWatchlists();
  const list = lists.data?.lists.find((l) => l.number === number)?.instruments ?? [];
  const quotes = useQuotes(list);
  const byName = new Map((quotes.data?.quotes ?? []).map((q) => [q.instrument, q]));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.getElementById(SEARCH_ID)?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const saved = (next: Watchlists) => queryClient.setQueryData(MARKET_KEYS.watchlists, next);
  const onError = (error: unknown) => toast.error(errorMessage(error));
  const add = useMutation({
    mutationFn: (instrument: string) =>
      bff<Watchlists>(`watchlists/${number}/items`, { method: 'POST', body: { instrument } }),
    onSuccess: saved,
    onError,
  });
  const remove = useMutation({
    mutationFn: (instrument: string) =>
      bff<Watchlists>(`watchlists/${number}/items?instrument=${encodeURIComponent(instrument)}`, {
        method: 'DELETE',
      }),
    onSuccess: saved,
    onError,
  });
  const reorder = useMutation({
    mutationFn: (instruments: string[]) =>
      bff<Watchlists>(`watchlists/${number}/order`, { method: 'PUT', body: { instruments } }),
    onSuccess: saved,
    onError: async (error) => {
      onError(error);
      await queryClient.invalidateQueries({ queryKey: MARKET_KEYS.watchlists });
    },
  });

  const max = lists.data?.maxPerList ?? 50;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border p-2">
        <InstrumentPicker
          inputId={SEARCH_ID}
          value={text}
          onChange={setText}
          onPick={(item) => {
            setText('');
            add.mutate(item.instrument);
          }}
          extraItems={matchIndices}
          canLoad={canTrade}
          disabled={false}
          placeholder="Search eg: infy, nifty bank, nifty fut  (Ctrl+K)"
        />
      </div>
      <div className="flex items-center justify-between px-3 py-2 text-xs text-fg-muted">
        <span>
          Watchlist {number} ({list.length}/{max})
        </span>
        {quotes.data?.note ? (
          <span className="truncate pl-2 text-warn" title={quotes.data.note}>
            {quotes.data.loginNeeded ? 'Log in to Zerodha for live prices' : 'Prices delayed'}
          </span>
        ) : null}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto" aria-label={`Watchlist ${number}`}>
        {lists.isPending ? <li className="px-3 py-2 text-sm text-fg-subtle">Loading…</li> : null}
        {lists.data && list.length === 0 ? (
          <li className="px-3 py-6 text-center text-sm text-fg-muted">
            Nothing here yet. Search above to add stocks, contracts or indices.
          </li>
        ) : null}
        {list.map((instrument) => (
          <Row
            key={instrument}
            instrument={instrument}
            quote={byName.get(instrument)}
            selected={instrument === selected}
            canTrade={canTrade}
            onSelect={() => onSelect(instrument)}
            onTrade={(side) => onTrade(instrument, side)}
            onMove={(by) => reorder.mutate(moved(list, instrument, by))}
            onRemove={() => remove.mutate(instrument)}
          />
        ))}
      </ul>
      <div role="tablist" aria-label="Watchlists" className="flex border-t border-border">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="tab"
            aria-selected={n === number}
            onClick={() => setNumber(n)}
            className={cn(
              'h-9 flex-1 text-sm tabular-nums',
              n === number
                ? 'bg-surface-2 font-medium text-accent shadow-[inset_0_2px_0_var(--accent)]'
                : 'text-fg-muted hover:bg-surface-2/60 hover:text-fg',
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function Row({
  instrument,
  quote,
  selected,
  canTrade,
  onSelect,
  onTrade,
  onMove,
  onRemove,
}: {
  instrument: string;
  quote: MarketQuote | undefined;
  selected: boolean;
  canTrade: boolean;
  onSelect: () => void;
  onTrade: (side: Side) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const { symbol, exchange } = splitName(instrument);
  const index = isIndex(instrument);
  const tone = changeTone(quote);
  const change = quote ? formatChange(quote) : null;
  return (
    <li
      className={cn(
        'group relative flex h-11 cursor-pointer items-center gap-2 border-b border-border/60 px-3 text-sm',
        selected ? 'bg-accent/10' : 'hover:bg-surface-2/60',
      )}
      onClick={onSelect}
    >
      <span className={cn('min-w-0 flex-1 truncate font-medium', TONE[tone])}>{symbol}</span>
      {exchange !== 'NSE' || index ? (
        <span className="shrink-0 rounded-sm bg-surface-2 px-1 text-[10px] text-fg-subtle uppercase">
          {index ? 'Index' : exchange}
        </span>
      ) : null}
      <span className="flex shrink-0 items-baseline gap-2 tabular-nums group-focus-within:invisible group-hover:invisible">
        {change ? <span className="text-xs text-fg-muted">{change}</span> : null}
        <span className={cn('w-20 text-right', TONE[tone])}>
          {formatQuotePrice(quote?.lastPrice)}
        </span>
      </span>
      <span
        className="invisible absolute inset-y-0 right-2 flex items-center gap-1 group-focus-within:visible group-hover:visible"
        onClick={(e) => e.stopPropagation()}
      >
        {canTrade && !index ? (
          <>
            <RowButton
              label={`Buy ${symbol}`}
              className="bg-up px-2.5 text-black"
              onClick={() => onTrade('LONG')}
            >
              B
            </RowButton>
            <RowButton
              label={`Sell ${symbol}`}
              className="bg-down px-2.5 text-white"
              onClick={() => onTrade('SHORT')}
            >
              S
            </RowButton>
          </>
        ) : null}
        <RowButton label="Move up" onClick={() => onMove(-1)}>
          <ArrowUp className="size-3.5" aria-hidden />
        </RowButton>
        <RowButton label="Move down" onClick={() => onMove(1)}>
          <ArrowDown className="size-3.5" aria-hidden />
        </RowButton>
        <RowButton label={`Remove ${symbol}`} onClick={onRemove}>
          <Trash2 className="size-3.5" aria-hidden />
        </RowButton>
      </span>
    </li>
  );
}

function RowButton({
  label,
  className,
  onClick,
  children,
}: {
  label: string;
  className?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'flex h-7 min-w-7 items-center justify-center rounded border border-border bg-surface text-xs font-semibold text-fg-muted hover:text-fg',
        className,
      )}
    >
      {children}
    </button>
  );
}
