'use client';

import { Button } from '@algotrade/ui/button';
import { cn } from '@algotrade/ui/cn';
import { Input } from '@algotrade/ui/input';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import { type KeyboardEvent, useId, useState } from 'react';

import { bff, errorMessage } from '@/lib/bff';
import { useDebounced } from '@/lib/use-debounced';

import {
  type InstrumentView,
  type ListStatus,
  type SearchResult,
  describe,
  listNote,
} from './model';

const KEYS = {
  all: ['instruments'] as const,
  search: (q: string) => ['instruments', 'search', q] as const,
};

/**
 * The instrument field of the order ticket: type a symbol or a company ("infy", "infosys",
 * "nifty 24000 ce") and pick from the broker's list. Typing EXCHANGE:SYMBOL by hand still works.
 */
export function InstrumentPicker({
  value,
  onChange,
  onPick,
  canLoad,
  disabled,
  placeholder = 'Search: INFY, Infosys, NIFTY 24000 CE',
  inputId,
  extraItems,
  className,
}: {
  value: string;
  /** Every keystroke: the ticket keeps the text, and what was picked is forgotten. */
  onChange: (text: string) => void;
  onPick: (item: InstrumentView) => void;
  /** Whether the user may load the list again ("Load now" needs broker:trade). */
  canLoad: boolean;
  disabled: boolean;
  placeholder?: string;
  /** The input's id, e.g. for a shortcut that focuses it. */
  inputId?: string;
  /** Shown before the list's matches for the text typed, e.g. indices, which the list leaves out. */
  extraItems?: (query: string) => InstrumentView[];
  className?: string;
}) {
  const queryClient = useQueryClient();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const query = value.trim();
  const debounced = useDebounced(query, 250);
  const search = useQuery({
    queryKey: KEYS.search(debounced),
    queryFn: ({ signal }) =>
      bff<SearchResult>(`instruments/search?q=${encodeURIComponent(debounced)}&limit=12`, {
        signal,
      }),
    enabled: open && debounced.length > 0,
    staleTime: 60_000,
    // While the list loads, ask again so the new list shows when it is in.
    refetchInterval: (q) => (q.state.data?.list.loading ? 2_000 : false),
    placeholderData: (previous) => previous,
    retry: false,
  });
  const load = useMutation({
    mutationFn: () => bff<ListStatus>('instruments/refresh', { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS.all }),
    onError: (error) => toast.error(errorMessage(error)),
  });

  const extra = extraItems ? extraItems(query) : [];
  const items = [
    ...extra,
    ...(search.data?.items ?? []).filter((i) => !extra.some((e) => e.instrument === i.instrument)),
  ];
  const status = search.data?.list;
  const shown = open && query.length > 0;

  const pick = (item: InstrumentView) => {
    onPick(item);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!shown) {
      if (event.key === 'ArrowDown') setOpen(true);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter' && items[active]) {
      event.preventDefault(); // pick, do not submit the ticket
      pick(items[active]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
        aria-hidden
      />
      <Input
        id={inputId}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && items[active] ? `${listId}-${active}` : undefined}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // Later than a click on a result, so the click still lands.
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="pl-9 uppercase placeholder:normal-case"
        disabled={disabled}
      />
      {shown ? (
        <div className="absolute z-20 mt-1 w-full min-w-72 overflow-hidden rounded-md border border-border bg-surface shadow-lg">
          <ul
            id={listId}
            role="listbox"
            aria-label="Instruments"
            className="max-h-80 overflow-y-auto py-1"
          >
            {items.map((item, i) => (
              <li
                key={item.instrument}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(item)}
                className={cn(
                  'grid cursor-pointer gap-0.5 px-3 py-1.5 text-sm',
                  i === active && 'bg-surface-2',
                )}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-mono font-medium">{item.symbol}</span>
                  <span className="truncate text-xs text-fg-muted">{item.name}</span>
                </span>
                <span className="text-xs text-fg-subtle">{describe(item)}</span>
              </li>
            ))}
            {search.data && items.length === 0 ? (
              <li className="px-3 py-2 text-sm text-fg-muted">
                Nothing matches “{query}”. Typing EXCHANGE:SYMBOL also works.
              </li>
            ) : null}
            {search.isError ? (
              <li className="px-3 py-2 text-sm text-down">{errorMessage(search.error)}</li>
            ) : null}
          </ul>
          {status && (status.loading || status.problem || !status.fresh || status.count === 0) ? (
            <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-fg-muted">
              <span>{listNote(status)}</span>
              {canLoad && !status.loading ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={load.isPending}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => load.mutate()}
                >
                  <RefreshCw aria-hidden /> Load now
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
