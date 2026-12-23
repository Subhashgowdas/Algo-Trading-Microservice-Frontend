import { cn } from '@algotrade/ui/cn';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { brandFonts } from '@/features/brand/fonts';
import { SiteFooter } from '@/features/marketing/site-footer';
import { SiteHeader } from '@/features/marketing/site-header';
import { getSession } from '@/server/session/current';

export const metadata: Metadata = {
  title: 'Terms, privacy and risk disclosure',
  description: 'The terms of use, privacy policy and risk disclosure of AlgoTrade.',
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfd' },
    { media: '(prefers-color-scheme: dark)', color: '#07090e' },
  ],
};

/**
 * The documents a new account agrees to. Their version is recorded with each consent
 * (auth-service ConsentService.DOCUMENT_VERSION): change both together.
 */
const VERSION = '23 December 2026';

export default async function LegalPage() {
  const signedIn = (await getSession()) !== null;
  return (
    <div className={cn('marketing flex min-h-dvh flex-col', brandFonts)}>
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 py-14 sm:px-8">
        <h1 className="text-[34px] leading-tight font-semibold tracking-[-0.035em]">
          Terms, privacy and risk disclosure
        </h1>
        <p className="mt-2 text-fg-muted">Version of {VERSION}.</p>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-4 text-sm font-medium">
          <a href="#terms" className="text-accent hover:underline">
            Terms of use
          </a>
          <a href="#privacy" className="text-accent hover:underline">
            Privacy policy
          </a>
          <a href="#risk" className="text-accent hover:underline">
            Risk disclosure
          </a>
        </nav>

        <Section id="terms" title="Terms of use">
          <p>
            AlgoTrade is software for planning trades, checking them against your own risk rules and
            sending orders to your own broker account. It is a technology platform: it is not a
            stockbroker, an investment adviser or a research analyst, and it gives no investment
            advice.
          </p>
          <ul>
            <li>
              You decide every strategy, rule and order. Orders are placed in your name, at your
              broker, under your broker&apos;s terms.
            </li>
            <li>
              Keep your password, authenticator app and backup codes private. Anything done with
              them is treated as done by you.
            </li>
            <li>
              Connect only broker accounts that you own, and follow your broker&apos;s and the
              exchanges&apos; rules for API trading.
            </li>
            <li>
              Features marked Beta, Coming soon or Planned may change, fail or never ship. Use paper
              mode before trading live.
            </li>
            <li>
              The service may be unavailable at times (maintenance, broker or network outages). Do
              not rely on it as your only way to manage open positions.
            </li>
          </ul>
        </Section>

        <Section id="privacy" title="Privacy policy">
          <p>
            We keep what is needed to run your account, and nothing is sold or shared for
            advertising.
          </p>
          <ul>
            <li>
              <strong>Account:</strong> your email, a hash of your password (never the password),
              your two-factor secret (encrypted) and hashes of your backup codes.
            </li>
            <li>
              <strong>Consents:</strong> what you agreed to at sign-up, with the time, IP address
              and browser, as a record of consent.
            </li>
            <li>
              <strong>Security:</strong> signed-in sessions with their browser and IP address,
              sign-in attempts and trusted browsers, to protect your account. You can see and end
              your sessions in Settings.
            </li>
            <li>
              <strong>Trading:</strong> broker API keys (encrypted), your rules, orders and their
              audit trail.
            </li>
            <li>
              <strong>Email:</strong> sign-in codes and security notices. Product updates only if
              you opted in, and you can opt out at any time.
            </li>
          </ul>
          <p>
            Ask the administrator to see, correct or delete your data. Some records, such as order
            history, may have to be kept as long as the law requires.
          </p>
        </Section>

        <Section id="risk" title="Risk disclosure">
          <p>
            Investments in the securities market are subject to market risks. Read all related
            documents carefully before investing.
          </p>
          <ul>
            <li>
              Trading can lose more than you expect, quickly. Futures and options carry a high risk
              of loss; most individual traders in equity derivatives lose money.
            </li>
            <li>
              Automated orders follow the rules you set, including rules that are wrong. Risk limits
              reduce losses; they do not prevent them.
            </li>
            <li>Past results, paper results and backtests do not predict future returns.</li>
            <li>
              Orders depend on your broker, the exchange and the network. They can be delayed,
              rejected or filled at a different price.
            </li>
          </ul>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      className="mt-12 grid scroll-mt-24 gap-4 text-[15.5px] text-fg-muted [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-fg [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-2 [&_ul]:pl-5"
    >
      <h2 className="text-2xl font-semibold tracking-tight text-fg">{title}</h2>
      {children}
    </section>
  );
}
