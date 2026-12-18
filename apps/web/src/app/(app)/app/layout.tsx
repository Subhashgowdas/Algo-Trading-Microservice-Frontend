import { Skeleton } from '@algotrade/ui/skeleton';
import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';

import { Logo } from '@/features/brand/logo';
import { SessionBanner } from '@/features/brokers/session-banner';
import { BrokerSessionWatch } from '@/features/brokers/session-watch';
import { MarketClock } from '@/features/shell/market-clock';
import { NavLinks } from '@/features/shell/nav-links';
import { UserMenu } from '@/features/shell/user-menu';
import { requireSession } from '@/server/session/current';
import { canManageRoles, canManageTradingDefaults, isBrokerAdmin } from '@/server/session/scopes';

/** The persistent shell: it stays mounted while the user moves between workspaces. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-cols-[15rem_minmax(0,1fr)] max-md:grid-cols-1">
      <aside className="sticky top-0 flex h-dvh flex-col gap-8 border-r border-border bg-surface/60 px-3 py-5 max-md:hidden">
        <Logo href="/app" className="px-2" />
        <NavLinks />
        <div className="mt-auto rounded-lg border border-border bg-bg/60 p-3 text-xs text-fg-muted">
          <p className="font-medium text-fg">Strategies are coming</p>
          <p className="mt-1">Connect your broker now so you are ready on launch day.</p>
          <Link
            href="/app/settings/brokers"
            className="mt-2 inline-block text-accent hover:underline"
          >
            Broker settings →
          </Link>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-border bg-bg/80 px-5 backdrop-blur-md">
          <Logo href="/app" className="md:hidden" />
          <MarketClock className="max-sm:hidden" />
          <div className="ml-auto flex items-center gap-3">
            <Suspense fallback={<Skeleton className="h-9 w-44 rounded-full" />}>
              <SignedInUser />
            </Suspense>
          </div>
        </header>
        <SessionBanner />
        <main className="flex-1 px-5 py-8">{children}</main>
        <footer className="border-t border-border px-5 py-4 text-xs text-fg-subtle">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2">
            <span>
              © {new Date().getFullYear()} AlgoTrade · Orders are placed through your own broker.
            </span>
            <Link href="/#risk" className="hover:text-fg">
              Risk disclosure
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}

async function SignedInUser() {
  const { session } = await requireSession();
  return (
    <>
      <BrokerSessionWatch userId={session.userId} />
      <UserMenu
        email={session.email}
        canEditBrokers={isBrokerAdmin(session)}
        canManageRoles={canManageRoles(session)}
        canManageTradingDefaults={canManageTradingDefaults(session)}
      />
    </>
  );
}
