import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { requireSession } from '@/server/session/current';

import { BrokerCallback } from './broker-callback';

export const metadata: Metadata = { title: 'Connecting broker', robots: { index: false } };

/**
 * Where the broker sends the user after its login (the redirect URL registered in the broker's
 * developer console, e.g. https://<app>/ZERODHA/callback?request_token=...&status=success&state=...).
 */
export default async function BrokerCallbackPage({
  params,
  searchParams,
}: PageProps<'/[broker]/callback'>) {
  const { broker } = await params;
  if (!/^[A-Za-z][A-Za-z0-9_-]{1,31}$/.test(broker)) notFound();
  const query = await searchParams;
  const one = (key: string) => {
    const value = query[key];
    return typeof value === 'string' ? value : undefined;
  };

  // Signed out meanwhile: sign in, then come back here with the same query.
  const search = new URLSearchParams();
  for (const key of ['request_token', 'status', 'state', 'action']) {
    const value = one(key);
    if (value) search.set(key, value);
  }
  await requireSession(`/${broker}/callback?${search.toString()}`);

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <BrokerCallback
        broker={broker.toUpperCase()}
        requestToken={one('request_token')}
        state={one('state')}
        status={one('status')}
      />
    </main>
  );
}
