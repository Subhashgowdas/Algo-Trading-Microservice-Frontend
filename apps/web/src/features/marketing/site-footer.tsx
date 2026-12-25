import Link from 'next/link';

import { Logo } from '@/features/brand/logo';

const COLUMNS = [
  {
    title: 'Platform',
    links: [
      { href: '/#platform', label: 'Modules' },
      { href: '/#risk-engine', label: 'Risk engine' },
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/#roadmap', label: 'Roadmap' },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/signup', label: 'Create account' },
      { href: '/login', label: 'Sign in' },
      { href: '/forgot-password', label: 'Reset password' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { href: '/#security', label: 'Security' },
      { href: '/#faq', label: 'FAQ' },
      { href: '/legal#risk', label: 'Risk disclosure' },
      { href: '/legal#terms', label: 'Terms and privacy' },
    ],
  },
] as const;

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border px-[max(5vw,16px)] pt-16 pb-10 text-[14.5px] text-fg-muted">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo />
            <p className="mt-4 max-w-[34ch]">
              A plan, risk control and execution in one trading platform, through the broker account
              you already have.
            </p>
          </div>
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="mb-3.5 text-sm font-semibold text-fg">{column.title}</h2>
              <ul className="grid gap-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="no-underline hover:text-fg">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div
          id="risk"
          className="mt-12 grid scroll-mt-20 gap-3.5 border-t border-border pt-7 text-[13px] leading-[1.65] text-fg-subtle"
        >
          <div className="rounded-xl border border-[color:light-dark(#f3d9b0,#4a3410)] bg-[color:light-dark(#fff8ec,#1a1307)] px-4.5 py-4 text-[color:light-dark(#6b4a12,#e8cfa4)]">
            <b>Risk disclosures on derivatives</b>
            <ul className="mt-2 list-disc pl-4.5">
              <li>
                91% of individual traders in equity F&amp;O incurred net losses in FY25 (SEBI study,
                July 2025).
              </li>
              <li>Individual traders&apos; net losses in FY25 totalled ₹1,05,603 crore.</li>
              <li>
                Automated trading can amplify losses through technical failures, latency or wrong
                parameters.
              </li>
            </ul>
          </div>
          <p>
            <b className="text-fg-muted">
              AlgoTrade is a technology platform, not a stockbroker or investment adviser.
            </b>{' '}
            Orders are placed through your own registered broker, who holds your funds and
            securities. Research, screeners and strategy tools are for information only and are not
            investment advice. Past or simulated performance does not indicate future results; no
            returns are guaranteed.
          </p>
          <p>
            Investments in the securities market are subject to market risks; read all related
            documents carefully before investing.
          </p>
          <p className="flex flex-wrap justify-between gap-2">
            <span>© {year} AlgoTrade. Interface previews on this page use sample data.</span>
            <span>NSE · BSE</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
