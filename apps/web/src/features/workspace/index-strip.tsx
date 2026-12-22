'use client';

import { cn } from '@algotrade/ui/cn';

import { changeTone, formatChange, formatQuotePrice } from './model';
import { useIndices } from './use-market';

const TONE = { up: 'text-up', down: 'text-down', flat: 'text-fg-muted' } as const;

/** The indices along the top: last price and the day's change, as Kite shows them. */
export function IndexStrip({ className }: { className?: string }) {
  const indices = useIndices();
  const items = indices.data?.indices ?? [];
  return (
    <div
      className={cn('flex items-center gap-5 overflow-x-auto px-4 text-xs', className)}
      aria-label="Indices"
    >
      {items.length === 0 ? (
        <span className="text-fg-subtle">
          {indices.isError ? 'Indices unavailable' : 'Indices…'}
        </span>
      ) : null}
      {items.map((index) => {
        const tone = changeTone(index.quote);
        const change = index.quote ? formatChange(index.quote) : null;
        return (
          <span
            key={index.instrument}
            className="flex shrink-0 items-baseline gap-1.5 tabular-nums"
          >
            <span className="font-medium text-fg">{index.label}</span>
            <span className={TONE[tone]}>{formatQuotePrice(index.quote?.lastPrice)}</span>
            {change ? <span className="text-[11px] text-fg-subtle">{change}</span> : null}
          </span>
        );
      })}
    </div>
  );
}
