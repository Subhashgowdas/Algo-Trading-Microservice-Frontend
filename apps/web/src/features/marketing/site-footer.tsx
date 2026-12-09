import Link from 'next/link';

import { Logo } from '@/features/brand/logo';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/#features', label: 'Features' },
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/#brokers', label: 'Supported brokers' },
      { href: '/#security', label: 'Security' },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/register', label: 'Create account' },
      { href: '/login', label: 'Sign in' },
      { href: '/forgot-password', label: 'Reset password' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { href: '/#faq', label: 'FAQ' },
      { href: '/#risk', label: 'Risk disclosure' },
    ],
  },
] as const;

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border bg-surface/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="grid content-start gap-4">
          <Logo />
          <p className="max-w-xs text-sm text-fg-muted">
            Rule-based trading for Indian markets, executed through the broker account you already
            have.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title} className="grid content-start gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-fg-subtle uppercase">
              {column.title}
            </h2>
            <ul className="grid gap-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href as '/'}
                    className="text-sm text-fg-muted transition-colors hover:text-fg"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div id="risk" className="border-t border-border">
        <div className="mx-auto grid max-w-6xl gap-3 px-5 py-6 text-xs leading-relaxed text-fg-subtle">
          <p>
            <strong className="font-medium text-fg-muted">Risk disclosure.</strong> Investments in
            the securities market are subject to market risks; read all related documents carefully
            before investing. Automated strategies can lose money quickly, and past performance does
            not indicate future results.
          </p>
          <p>
            AlgoTrade is software. It is not a stock broker, investment adviser or research analyst,
            and it does not hold client funds or securities. Orders are placed through your own
            broker account and its API, under your broker&apos;s terms.
          </p>
          <p className="flex flex-wrap justify-between gap-2 pt-2">
            <span>© {year} AlgoTrade. Made in India.</span>
            <span>NSE · BSE</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
