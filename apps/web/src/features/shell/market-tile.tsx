'use client';

import { useEffect, useState } from 'react';

import { type MarketStatus, marketStatus } from '@/lib/market-hours';

const LABEL = { open: 'Open', 'pre-open': 'Pre-open', closed: 'Closed' } as const;
const TONE = { open: 'text-up', 'pre-open': 'text-warn', closed: 'text-fg' } as const;

export function MarketTile() {
  const [status, setStatus] = useState<MarketStatus | null>(null);
  useEffect(() => {
    const tick = () => setStatus(marketStatus(new Date()));
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      <p className={`text-xl font-semibold ${status ? TONE[status.phase] : ''}`}>
        {status ? LABEL[status.phase] : '—'}
      </p>
      <p className="text-xs text-fg-subtle">{status?.next ?? 'NSE · BSE regular hours'}</p>
    </>
  );
}
