import { Skeleton } from '@algotrade/ui/skeleton';
import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';

import { NavLinks } from '@/features/shell/nav-links';
import { UserMenu } from '@/features/shell/user-menu';
import { requireSession } from '@/server/session/current';

/** The persistent shell: it stays mounted while the user moves between workspaces. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-cols-[13.5rem_1fr] max-md:grid-cols-1">
      <aside className="sticky top-0 flex h-dvh flex-col gap-6 border-r border-border bg-surface px-3 py-4 max-md:hidden">
        <Link href="/app" className="flex items-center gap-2 px-2 text-sm font-semibold">
          <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
            <rect width="32" height="32" rx="7" className="fill-surface-2" />
            <path
              d="M7 21l6-7 5 4 7-9"
              fill="none"
              className="stroke-accent"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          AlgoTrade
        </Link>
        <NavLinks />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex h-12 items-center justify-between gap-4 border-b border-border bg-bg/85 px-5 backdrop-blur">
          <span className="text-xs text-fg-subtle">NSE · BSE</span>
          <Suspense fallback={<Skeleton className="h-6 w-40" />}>
            <SignedInUser />
          </Suspense>
        </header>
        <main className="flex-1 px-5 py-6">{children}</main>
      </div>
    </div>
  );
}

async function SignedInUser() {
  const { session } = await requireSession();
  return <UserMenu email={session.email} />;
}
