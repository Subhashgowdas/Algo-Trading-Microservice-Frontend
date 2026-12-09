import { Button } from '@algotrade/ui/button';
import {
  ArrowRight,
  BellRing,
  ChevronDown,
  FileClock,
  KeyRound,
  Landmark,
  LineChart,
  Lock,
  type LucideIcon,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { ProductPreview } from '@/features/marketing/product-preview';
import { SiteFooter } from '@/features/marketing/site-footer';
import { SiteHeader } from '@/features/marketing/site-header';
import { getSession } from '@/server/session/current';

export const metadata: Metadata = {
  title: { absolute: 'AlgoTrade · Rule-based trading through your own broker' },
  description:
    'Automate your trading rules on NSE and BSE with risk limits, while funds and orders stay in your own broker account.',
};

interface Feature {
  icon: LucideIcon;
  title: string;
  body: string;
  soon?: boolean;
}

const FEATURES: Feature[] = [
  {
    icon: Landmark,
    title: 'Your broker, your account',
    body: 'Connect Zerodha with your own API app. Orders are placed in your account; AlgoTrade never holds funds or securities.',
  },
  {
    icon: KeyRound,
    title: 'Encrypted credentials',
    body: 'API secrets are encrypted with AES-256 before they are stored and are never shown again, not even to you.',
  },
  {
    icon: Workflow,
    title: 'Strategy builder',
    body: 'Describe entries, exits and position sizing as rules, then run them on live prices without writing code.',
    soon: true,
  },
  {
    icon: ShieldCheck,
    title: 'Risk guardrails',
    body: 'Daily loss limits, position caps and a kill switch that stop a strategy before it can hurt the account.',
    soon: true,
  },
  {
    icon: LineChart,
    title: 'Live market data',
    body: 'Streaming prices and charts in a terminal built for long sessions: dense, fast and easy on the eyes.',
    soon: true,
  },
  {
    icon: FileClock,
    title: 'Full audit trail',
    body: 'Every signal, order and change is recorded with a timestamp, so you can see exactly what ran and why.',
    soon: true,
  },
];

const STEPS = [
  {
    title: 'Connect your broker',
    body: 'Create an API app at your broker, paste the key and secret, and log in once each trading day.',
  },
  {
    title: 'Define your rules',
    body: 'Pick instruments, entry and exit conditions, and how much capital each strategy may use.',
  },
  {
    title: 'Run with guardrails',
    body: 'Strategies trade within the limits you set. Pause, stop or flatten from one screen.',
  },
];

const SECURITY = [
  'Tokens stay on our servers; your browser only holds a secure, HttpOnly session cookie.',
  'Broker secrets are encrypted with AES-256-GCM and bound to your account.',
  'Every broker login is checked with a one-time state value, so nobody can hijack it.',
  'See every signed-in browser and end any session from Settings.',
];

const BROKERS = [
  { name: 'Zerodha', available: true },
  { name: 'Fyers', available: false },
  { name: 'Upstox', available: false },
  { name: 'Angel One', available: false },
  { name: 'Dhan', available: false },
  { name: 'Groww', available: false },
];

const FAQ = [
  {
    q: 'Do I need to move my money to AlgoTrade?',
    a: 'No. Your funds and holdings stay with your broker. AlgoTrade connects through your broker’s official API and places orders in your account.',
  },
  {
    q: 'Which brokers are supported?',
    a: 'Zerodha (Kite Connect) today. Fyers, Upstox, Angel One, Dhan and Groww are next.',
  },
  {
    q: 'Why do I log in to my broker every day?',
    a: 'Indian brokers end API sessions every morning by design. One click from AlgoTrade opens your broker’s login and reconnects for the day.',
  },
  {
    q: 'Is automated trading allowed for retail traders?',
    a: 'Yes, through registered broker APIs. SEBI’s retail algo framework applies to all brokers from 1 April 2026, and your broker applies its controls to every order.',
  },
  {
    q: 'What does AlgoTrade store about me?',
    a: 'Your email, a password hash, encrypted broker credentials and the sessions you are signed in with. Never your broker password.',
  },
];

export default async function HomePage() {
  const signedIn = (await getSession()) !== null;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader signedIn={signedIn} />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)] bg-[size:48px_48px] opacity-40"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-16 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
            <div className="grid gap-6">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-xs text-fg-muted">
                <span className="size-1.5 rounded-full bg-up" /> Now live for Zerodha · NSE &amp;
                BSE
              </span>
              <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem] lg:leading-[1.05]">
                Trade by rules,{' '}
                <span className="bg-gradient-to-r from-accent to-up bg-clip-text text-transparent">
                  not by impulse.
                </span>
              </h1>
              <p className="max-w-xl text-base text-pretty text-fg-muted sm:text-lg">
                AlgoTrade turns your trading plan into strategies that run on live prices, with risk
                limits you set, through the broker account you already have.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-11 px-6">
                  <Link href={signedIn ? '/app' : '/register'}>
                    {signedIn ? 'Open terminal' : 'Get started free'} <ArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="secondary" className="h-11 px-6">
                  <a href="#how-it-works">See how it works</a>
                </Button>
              </div>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-fg-subtle">
                <li className="flex items-center gap-1.5">
                  <Lock className="size-3.5" aria-hidden /> Funds stay with your broker
                </li>
                <li className="flex items-center gap-1.5">
                  <KeyRound className="size-3.5" aria-hidden /> AES-256 encrypted keys
                </li>
                <li className="flex items-center gap-1.5">
                  <BellRing className="size-3.5" aria-hidden /> No tokens in your browser
                </li>
              </ul>
            </div>
            <ProductPreview />
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20">
            <SectionHeading
              eyebrow="Product"
              title="Everything between your idea and the order"
              body="Built like a trading desk: your broker executes, AlgoTrade decides when, and you stay in control."
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <article
                  key={f.title}
                  className="group grid content-start gap-3 rounded-xl border border-border bg-surface/60 p-6 transition-colors hover:border-border-strong hover:bg-surface"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-lg bg-accent/12 text-accent">
                      <f.icon className="size-5" aria-hidden />
                    </span>
                    {f.soon ? (
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-fg-subtle">
                        Coming soon
                      </span>
                    ) : (
                      <span className="rounded-full bg-up/15 px-2 py-0.5 text-[11px] text-up">
                        Available
                      </span>
                    )}
                  </div>
                  <h3 className="font-medium">{f.title}</h3>
                  <p className="text-sm text-fg-muted">{f.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-t border-border bg-surface/30">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20">
            <SectionHeading eyebrow="How it works" title="From plan to live in three steps" />
            <ol className="grid gap-4 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className="relative grid content-start gap-3 rounded-xl border border-border bg-bg p-6"
                >
                  <span className="num grid size-9 place-items-center rounded-full border border-accent/40 bg-accent/10 text-sm font-semibold text-accent">
                    {i + 1}
                  </span>
                  <h3 className="font-medium">{step.title}</h3>
                  <p className="text-sm text-fg-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2">
            <SectionHeading
              eyebrow="Security"
              title="Built so a leak cannot trade your account"
              body="Trading credentials are the most sensitive thing you own online. The architecture assumes that and keeps them out of reach."
            />
            <ul className="grid gap-3">
              {SECURITY.map((item) => (
                <li
                  key={item}
                  className="flex gap-3 rounded-lg border border-border bg-surface/60 p-4 text-sm"
                >
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-up" aria-hidden />
                  <span className="text-fg-muted">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Brokers */}
        <section id="brokers" className="scroll-mt-20 border-t border-border bg-surface/30">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20">
            <SectionHeading eyebrow="Brokers" title="Works with the broker you already use" />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {BROKERS.map((b) => (
                <li
                  key={b.name}
                  className="grid justify-items-center gap-2 rounded-xl border border-border bg-bg px-4 py-5 text-center"
                >
                  <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-sm font-semibold">
                    {b.name.charAt(0)}
                  </span>
                  <span className="text-sm font-medium">{b.name}</span>
                  <span
                    className={b.available ? 'text-[11px] text-up' : 'text-[11px] text-fg-subtle'}
                  >
                    {b.available ? 'Available' : 'Coming soon'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto grid max-w-3xl gap-10 px-5 py-20">
            <SectionHeading eyebrow="FAQ" title="Questions traders ask first" center />
            <div className="divide-y divide-border rounded-xl border border-border bg-surface/60">
              {FAQ.map((item) => (
                <details key={item.q} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown
                      className="size-4 shrink-0 text-fg-subtle transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="mt-3 text-sm text-fg-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Call to action */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-surface px-8 py-14 text-center">
              <div
                aria-hidden
                className="absolute inset-0 -z-0 bg-[radial-gradient(50%_80%_at_50%_0%,color-mix(in_oklch,var(--accent)_18%,transparent),transparent)]"
              />
              <div className="relative grid justify-items-center gap-5">
                <h2 className="text-3xl font-semibold tracking-tight text-balance">
                  Connect your broker in two minutes
                </h2>
                <p className="max-w-lg text-fg-muted">
                  Create your account, add your Kite API app, and you are ready for the next
                  session.
                </p>
                <Button asChild size="lg" className="h-11 px-6">
                  <Link href={signedIn ? '/app/settings/brokers' : '/register'}>
                    {signedIn ? 'Connect a broker' : 'Create free account'}{' '}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
  center = false,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  center?: boolean;
}) {
  return (
    <div
      className={center ? 'grid justify-items-center gap-3 text-center' : 'grid max-w-2xl gap-3'}
    >
      <span className="text-xs font-semibold tracking-widest text-accent uppercase">{eyebrow}</span>
      <h2 className="text-3xl font-semibold tracking-tight text-balance">{title}</h2>
      {body ? <p className="text-pretty text-fg-muted">{body}</p> : null}
    </div>
  );
}
