'use client';

import { cn } from '@algotrade/ui/cn';
import { useEffect, useState } from 'react';

import { type MarketStatus, marketStatus } from '@/lib/market-hours';

const LABEL = { open: 'Market open', 'pre-open': 'Pre-open', closed: 'Market closed' } as const;
const DOT = { open: 'bg-up', 'pre-open': 'bg-warn', closed: 'bg-fg-subtle' } as const;

/** NSE session state, worked out in the browser (the server's clock would freeze it at render). */
export function MarketClock({ className }: { className?: string }) {
  const [status, setStatus] = useState<MarketStatus | null>(null);
  useEffect(() => {
    const tick = () => setStatus(marketStatus(new Date()));
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);

  if (!status) return <span className={cn('h-6 w-40', className)} aria-hidden />;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border border-border px-2.5 py-1 text-xs',
        className,
      )}
      title="NSE regular session hours (IST); exchange holidays are not shown"
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          DOT[status.phase],
          status.phase === 'open' && 'animate-pulse',
        )}
      />
      <span className="font-medium text-fg">{LABEL[status.phase]}</span>
      <span className="text-fg-subtle">{status.next}</span>
    </span>
  );
}
