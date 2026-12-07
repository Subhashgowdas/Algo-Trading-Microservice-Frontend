import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <header className="flex h-14 items-center px-6">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
          <Logo />
          AlgoTrade
        </Link>
      </header>
      <main className="grid place-items-center px-4 py-10">{children}</main>
      <footer className="px-6 py-4 text-center text-xs text-fg-subtle">
        Trading involves risk. Orders go to your own broker account.
      </footer>
    </div>
  );
}

function Logo() {
  return (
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
  );
}
