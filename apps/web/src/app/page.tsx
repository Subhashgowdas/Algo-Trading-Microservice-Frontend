import { Button } from '@algotrade/ui/button';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getSession } from '@/server/session/current';

export default async function HomePage() {
  if (await getSession()) redirect('/app');
  return (
    <main className="mx-auto grid min-h-dvh max-w-3xl content-center gap-8 px-6">
      <div className="grid gap-4">
        <span className="text-xs font-medium tracking-widest text-accent uppercase">AlgoTrade</span>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Rule-based trading on NSE and BSE, through your own broker account.
        </h1>
        <p className="max-w-xl text-pretty text-fg-muted">
          Connect your broker, watch the market and place orders from one screen. Your funds and
          orders stay at your broker; AlgoTrade never holds them.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/register">Create account</Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
      <p className="text-xs text-fg-subtle">
        Trading in securities involves risk of loss. Automated strategies can lose money quickly.
      </p>
    </main>
  );
}
