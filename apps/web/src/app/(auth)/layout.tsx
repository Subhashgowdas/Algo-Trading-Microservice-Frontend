import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Logo } from '@/features/brand/logo';

const POINTS = [
  'Orders go to your own broker account',
  'API secrets encrypted with AES-256',
  'Risk limits on every strategy',
];

/** Sign-in pages: the form on the right, the product promise on the left (wide screens). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-surface/50 p-10 lg:flex lg:flex-col">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(70%_50%_at_20%_0%,color-mix(in_oklch,var(--accent)_20%,transparent),transparent)]"
        />
        <Logo className="relative" />
        <div className="relative mt-auto grid gap-6">
          <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">
            Your trading plan, executed exactly as written.
          </p>
          <ul className="grid gap-3">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2.5 text-sm text-fg-muted">
                <CheckCircle2 className="size-4 text-up" aria-hidden /> {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-10 text-xs text-fg-subtle">
          Investments in the securities market are subject to market risks.
        </p>
      </aside>
      <div className="flex flex-col">
        <header className="flex h-16 items-center justify-between px-6 lg:justify-end">
          <Logo className="lg:hidden" />
          <Link href="/" className="text-sm text-fg-muted hover:text-fg">
            ← Back to home
          </Link>
        </header>
        <main className="grid flex-1 place-items-center px-4 py-10">{children}</main>
        <footer className="px-6 py-5 text-center text-xs text-fg-subtle">
          © {new Date().getFullYear()} AlgoTrade · Orders are placed through your own broker.
        </footer>
      </div>
    </div>
  );
}
