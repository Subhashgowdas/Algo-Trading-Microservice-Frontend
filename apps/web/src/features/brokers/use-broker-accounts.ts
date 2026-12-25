'use client';

import type { BrokerAccountView } from '@algotrade/api-client';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { bff } from '@/lib/bff';

import { brokerKeys } from './query-keys';

/** The user's broker accounts, shared by every component on the page (one request). */
export function useBrokerAccounts(initialAccounts?: BrokerAccountView[]) {
  return useQuery({
    queryKey: brokerKeys.accounts(),
    queryFn: ({ signal }) => bff<BrokerAccountView[]>('broker-accounts', { signal }),
    ...(initialAccounts ? { initialData: initialAccounts } : {}),
  });
}

/** The current time, updated every `intervalMs`, so session states and countdowns move on their own. */
export function useNow(intervalMs = 15_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
