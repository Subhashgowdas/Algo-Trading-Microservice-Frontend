import { Button } from '@algotrade/ui/button';
import { cn } from '@algotrade/ui/cn';
import { ArrowRight, Clock3, type LucideIcon, Octagon, ShieldCheck, Target } from 'lucide-react';
import Link from 'next/link';

import { UPCOMING_BROKERS } from '@/features/brokers/broker-directory';

import {
  availabilitySummary,
  combinedStatus,
  type ModuleId,
  moduleById,
  roadmap,
  type Status,
} from './modules';
import { Band, SectionHeading, StatusPill, TickList } from './ui';

/** The home page's sections, top to bottom. Statuses come from modules.ts. */

const pillButton = 'h-12 rounded-full px-[22px] text-[15.5px] font-semibold';

export function Announcement() {
  return (
    <div className="bg-fg px-[max(5vw,16px)] py-2.5 text-center text-sm text-bg">
      <span className="opacity-75">Now available:</span> {availabilitySummary().banner}{' '}
      <a href="#roadmap" className="ml-1 font-semibold whitespace-nowrap no-underline">
        See what&apos;s coming →
      </a>
    </div>
  );
}

export function BrokerStrip() {
  return (
    <div className="border-y border-border bg-surface px-[max(5vw,16px)] py-7">
      <ul className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-8 gap-y-3.5 text-[14.5px] text-fg-subtle">
        <li>Connects to</li>
        <li className="inline-flex items-center gap-2 text-lg font-semibold tracking-[-0.02em] text-fg">
          <StatusPill status={moduleById('execution').status} />
          Zerodha
        </li>
        {UPCOMING_BROKERS.map((name) => (
          <li key={name} className="text-lg font-medium tracking-[-0.02em]">
            {name}
          </li>
        ))}
        <li>
          <StatusPill status="soon" label="More brokers coming soon" />
        </li>
      </ul>
    </div>
  );
}

const PRINCIPLES = [
  ['Research', 'Know why something is moving before you act on it.'],
  ['Rules', 'Every trade starts as a plan: entry, stop, target and size.'],
  ['Risk', 'Every order sized and checked against your limits.'],
  ['Review', 'Look back at which habits helped and which hurt.'],
] as const;

export function WhySection() {
  return (
    <Band>
      <SectionHeading
        kicker="Why AlgoTrade"
        title="Most traders don't lack ideas. They lack a process."
        sub="Professional desks win on discipline: they research, size every position, follow rules and review every trade. AlgoTrade turns that process into software."
      />
      <dl className="mt-12 grid border-t border-border sm:grid-cols-2 lg:grid-cols-4">
        {PRINCIPLES.map(([name, text]) => (
          <div key={name} className="pt-6 pr-6">
            <dt className="mb-2 text-[34px] leading-[1.05] font-semibold tracking-[-0.04em] text-accent">
              {name}
            </dt>
            <dd className="text-[15px] text-fg-muted">{text}</dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}

const STEPS: readonly { title: string; body: string; label: string; modules: ModuleId[] }[] = [
  {
    title: 'Discover',
    body: "News and screeners show what's moving and why.",
    label: 'News · Screeners',
    modules: ['news', 'screeners'],
  },
  {
    title: 'Research',
    body: 'Fundamentals and indicators side by side.',
    label: 'Research',
    modules: ['research'],
  },
  {
    title: 'Decide',
    body: 'Write the idea as a plan with entry, stop, target and size.',
    label: 'Trade plans',
    modules: ['risk'],
  },
  {
    title: 'Check',
    body: 'Size it and pass every risk rule.',
    label: 'Risk engine',
    modules: ['risk'],
  },
  {
    title: 'Execute',
    body: 'Send it to your broker with the stop attached.',
    label: 'Execution',
    modules: ['execution'],
  },
  {
    title: 'Review',
    body: 'Learn from the journal and analytics.',
    label: 'Journal',
    modules: ['journal'],
  },
];

export function LifecycleSection() {
  return (
    <Band id="how-it-works">
      <SectionHeading kicker="How it works" title="From idea to order, with every step checked." />
      <ol className="relative mt-13 grid gap-x-3 gap-y-7 sm:grid-cols-2 lg:grid-cols-6 lg:before:absolute lg:before:inset-x-6 lg:before:top-[23px] lg:before:h-0.5 lg:before:bg-gradient-to-r lg:before:from-accent lg:before:to-accent/20">
        {STEPS.map((step, i) => {
          const status = combinedStatus(step.modules);
          return (
            <li key={step.title} className="relative">
              <span className="num mb-4 grid size-12 place-items-center rounded-full border-2 border-accent bg-surface font-mono text-[17px] font-semibold text-accent">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="text-[19px] font-semibold tracking-[-0.01em]">{step.title}</h3>
              <p className="mt-1.5 mb-2 text-[15px] text-fg-muted">{step.body}</p>
              <p className="flex flex-wrap items-center gap-2 font-mono text-[12.5px] font-medium text-fg-subtle">
                {step.label}
                <StatusPill status={status} className="font-sans" />
              </p>
            </li>
          );
        })}
      </ol>
    </Band>
  );
}

const RISK_POINTS: readonly { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: 'Loss limits that stop the day',
    body: 'Per trade, per day and per week, so one bad session cannot become a bad month.',
  },
  {
    icon: Clock3,
    title: 'Cooling-off after losses',
    body: 'A pause after a loss and a stop after a losing streak, against revenge trading.',
  },
  {
    icon: Octagon,
    title: 'One-tap kill switch',
    body: 'Stops all new entries at once; exits keep working.',
  },
  {
    icon: Target,
    title: 'No plan, no order',
    body: 'Every entry needs a stop and a target, and the stop is placed at your broker.',
  },
];

/** Rule names as order-service calls them; values are samples. */
const RISK_RULES: readonly [string, string, string, 'pass' | 'warn' | 'clear', string?][] = [
  ['Risk per trade', '1.0%', '0.31%', 'pass'],
  ['Daily loss limit', '3.0%', '1.14%', 'warn', '38% used'],
  ['Weekly loss limit', '6.0%', '1.10%', 'pass'],
  ['Max open positions', '5', '2', 'pass'],
  ['Entries per day', '6', '3', 'pass'],
  ['Losses in a row', '3', '1', 'pass'],
  ['Pause after a loss', '10 min', '—', 'clear'],
  ['Min reward : risk', '1.5', '2.0', 'pass'],
];

export function RiskSection() {
  return (
    <Band
      id="risk-engine"
      alt
      className="grid items-center gap-[clamp(36px,6vw,84px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
    >
      <div>
        <SectionHeading
          kicker={
            <span className="inline-flex items-center gap-2">
              Risk engine <StatusPill status={moduleById('risk').status} className="font-sans" />
            </span>
          }
          title="Discipline that runs before every order."
          sub="Set your rules once. AlgoTrade checks them before every order, and if one fails, the order never leaves."
        />
        <ul className="mt-7.5 grid gap-5">
          {RISK_POINTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="grid grid-cols-[40px_1fr] gap-3.5">
              <span className="grid size-10 place-items-center rounded-[11px] bg-accent/12 text-accent">
                <Icon className="size-5" strokeWidth={1.8} aria-hidden />
              </span>
              <div>
                <b className="block">{title}</b>
                <span className="text-[15.5px] text-fg-muted">{body}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <figure className="overflow-hidden rounded-[18px] border border-border bg-bg scheme-dark shadow-[0_40px_100px_-40px_#0b1a5a99]">
        <figcaption className="flex flex-wrap items-center gap-2.5 border-b border-border bg-surface px-5 py-4.5">
          <b>Risk policy</b>
          <span className="ml-auto text-[12.5px] text-fg-muted">Sample values</span>
        </figcaption>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="text-left text-fg-subtle">
                {['Rule', 'Limit', 'Today', 'Status'].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="border-b border-border px-5 py-2.5 font-medium"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RISK_RULES.map(([rule, limit, today, state, note]) => (
                <tr
                  key={rule}
                  className="[&>td]:border-b [&>td]:border-border/60 [&>td]:px-5 [&>td]:py-3 [&>td]:whitespace-nowrap"
                >
                  <td>{rule}</td>
                  <td className="num font-mono">{limit}</td>
                  <td className="num font-mono">{today}</td>
                  <td>
                    <span
                      className={cn(
                        'inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11.5px] font-medium',
                        state === 'warn' ? 'bg-warn/15 text-warn' : 'bg-up/15 text-up',
                      )}
                    >
                      <span className="size-1.5 rounded-full bg-current" />
                      {note ?? (state === 'clear' ? 'Clear' : 'Pass')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
    </Band>
  );
}

const AUDIENCES: readonly {
  kicker: string;
  title: string;
  body: string;
  items: string[];
  status: Status;
  dark?: boolean;
}[] = [
  {
    kicker: 'Everyday traders',
    title: 'Trade daily, with a plan',
    body: 'For active traders who want structure, not more tips.',
    items: [
      'Risk rules with safe defaults',
      'Paper mode before real money',
      'A stop and target on every trade',
      'A kill switch for bad days',
    ],
    status: 'live',
  },
  {
    kicker: 'Professional traders',
    title: 'Systematic and multi-account',
    body: 'For traders running several strategies across brokers.',
    items: [
      'Quant lab with walk-forward tests',
      'Multi-broker routing',
      'Portfolio-level exposure limits',
      'API and audit export',
    ],
    status: 'soon',
  },
  {
    kicker: 'Institutions & brokers',
    title: 'The platform inside your stack',
    body: 'For prop desks, funds and brokers.',
    items: [
      'Custom house and regulator rule packs',
      'White-label terminal',
      'Private-cloud or on-premise deployment',
    ],
    status: 'planned',
    dark: true,
  },
];

export function SolutionsSection({ signedIn }: { signedIn: boolean }) {
  return (
    <Band id="solutions">
      <SectionHeading kicker="Solutions" title="One platform, three kinds of trader." />
      <div className="mt-13 grid gap-3.5 md:grid-cols-[repeat(auto-fit,minmax(min(100%,330px),1fr))]">
        {AUDIENCES.map((a) => (
          <article
            key={a.kicker}
            className={cn(
              'flex flex-col rounded-[18px] border border-border bg-surface p-7.5',
              a.dark && 'bg-bg scheme-dark',
            )}
          >
            <p className="font-mono text-[13px] font-medium text-accent">{a.kicker}</p>
            <h3 className="my-2.5 text-2xl font-semibold tracking-[-0.025em]">{a.title}</h3>
            <p className="mb-4.5 text-[15.5px] text-fg-muted">{a.body}</p>
            <TickList items={a.items} className="mb-6 flex-1" />
            {a.status === 'live' ? (
              <Button asChild variant="secondary" className={cn(pillButton, 'w-fit bg-surface')}>
                <Link href={signedIn ? '/app/trading' : '/signup'}>
                  {signedIn ? 'Open terminal' : 'Start free'}
                </Link>
              </Button>
            ) : (
              <StatusPill status={a.status} className="w-fit" />
            )}
          </article>
        ))}
      </div>
    </Band>
  );
}

const MARKETS: readonly [string, string, string, Status][] = [
  [
    'India',
    'SEBI · NSE · BSE',
    'Retail algo framework, algo IDs, order-rate limits, F&O rules',
    moduleById('compliance').status,
  ],
  ['United States', 'SEC · FINRA', 'Market access, pattern day trading, best execution', 'planned'],
  ['United Kingdom', 'FCA', 'Consumer duty and conduct rules', 'planned'],
  ['European Union', 'ESMA · MiFID II', 'Algorithmic trading controls and reporting', 'planned'],
  ['Singapore', 'MAS', 'Technology risk and conduct rules', 'planned'],
  ['UAE', 'SCA · DFSA', 'Conduct and market rules', 'planned'],
];

export function ComplianceSection() {
  return (
    <Band id="compliance" alt>
      <SectionHeading
        kicker="Compliance"
        title="Regulation built into the engine, market by market."
        sub="Regulator, exchange and broker rules will run as rule packs before every order, starting with India."
      />
      <ul className="mt-12 border-t border-border">
        {MARKETS.map(([market, regulators, scope, status]) => (
          <li
            key={market}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 border-b border-border py-5 md:grid-cols-[200px_1fr_200px_auto] md:gap-5"
          >
            <b className="text-[19px] tracking-[-0.02em]">{market}</b>
            <span className="col-span-full row-start-2 text-[15px] text-fg-muted md:col-span-1 md:row-start-auto">
              {scope}
            </span>
            <span className="col-span-full row-start-3 font-mono text-[13px] text-fg-subtle md:col-span-1 md:row-start-auto">
              {regulators}
            </span>
            <StatusPill
              status={status}
              className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto"
            />
          </li>
        ))}
      </ul>
    </Band>
  );
}

export function RoadmapSection() {
  return (
    <Band id="roadmap">
      <SectionHeading
        kicker="Roadmap"
        title="What's live, and what's next."
        sub="Each module is marked as it ships. Anything not marked Available is not in the product yet."
      />
      <div className="mt-13 grid gap-3.5 lg:grid-cols-3">
        {roadmap().map((column, i) => (
          <section
            key={column.title}
            aria-labelledby={`roadmap-${i}`}
            className={cn(
              'rounded-[18px] border border-border bg-surface p-6.5',
              i === 0 && 'border-2 border-accent',
            )}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 id={`roadmap-${i}`} className="text-xl font-semibold tracking-[-0.02em]">
                {column.title}
              </h3>
              <StatusPill status={column.status} label={i === 0 ? 'Live' : undefined} />
            </div>
            <ul>
              {column.items.map((item) => (
                <li
                  key={item.title}
                  className="flex justify-between gap-2.5 border-t border-border py-2.5 text-[15px]"
                >
                  {item.title}
                  {item.status === 'beta' ? <StatusPill status="beta" /> : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Band>
  );
}

const SECURITY: readonly { title: string; body: string; status: Status }[] = [
  {
    title: 'Your funds never move',
    body: 'Money and securities stay with your broker. AlgoTrade only sends orders you authorise.',
    status: 'live',
  },
  {
    title: 'Encrypted broker keys',
    body: 'API secrets are encrypted with AES-256-GCM before they are stored, and never shown again.',
    status: 'live',
  },
  {
    title: 'No tokens in your browser',
    body: 'Tokens stay on our servers; your browser holds only a secure, HttpOnly session cookie.',
    status: 'live',
  },
  {
    title: 'Daily broker sessions',
    body: 'Broker sessions end every morning by design. One click reconnects for the day.',
    status: 'live',
  },
  {
    title: 'Complete audit trail',
    body: 'Every order, risk check, change and kill-switch event is logged with a timestamp.',
    status: 'live',
  },
  {
    title: 'Signed-in devices',
    body: 'See every browser signed in to your account and end any session from Settings.',
    status: 'live',
  },
  {
    title: 'Two-factor sign-in',
    body: 'An authenticator code on every sign-in, with backup codes and trusted browsers.',
    status: 'live',
  },
  {
    title: 'Hosted in India',
    body: 'Servers in India on a static IP registered with your broker, as SEBI requires.',
    status: 'soon',
  },
];

export function SecuritySection() {
  return (
    <Band id="security" alt>
      <SectionHeading
        kicker="Security & reliability"
        title="Built so a leak cannot trade your account."
      />
      <ul className="mt-12 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {SECURITY.map((s) => (
          <li key={s.title} className="rounded-2xl border border-border bg-surface p-6">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <b className="text-[17px] tracking-[-0.01em]">{s.title}</b>
              {s.status === 'live' ? null : <StatusPill status={s.status} />}
            </div>
            <p className="text-[15px] text-fg-muted">{s.body}</p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

const VALUES = [
  ['Process over prediction', 'We help you follow a tested plan. We never promise outcomes.'],
  ['Risk first', 'Every feature starts with how it could lose someone money.'],
  ['Your money stays yours', 'Funds stay with your broker, always.'],
  ['Compliant by design', "Each market's rules belong in the engine, not in a manual."],
  ['Ship and improve', 'Rules, data and tools improve continuously, in the open.'],
] as const;

export function AboutSection() {
  return (
    <Band id="about" className="grid gap-[clamp(36px,6vw,92px)] lg:grid-cols-2">
      <div>
        <SectionHeading kicker="Principles" title="What we believe" />
        <p className="mt-4.5 text-[clamp(26px,3.2vw,38px)] leading-[1.2] tracking-[-0.035em]">
          The discipline of a professional trading desk,{' '}
          <span className="text-accent">for every trader.</span>
        </p>
        <p className="mt-4 max-w-[60ch] text-[18.5px] text-fg-muted">
          Most losses come from a broken process rather than bad ideas. AlgoTrade is built around
          that process.
        </p>
      </div>
      <dl className="border-t border-border">
        {VALUES.map(([name, text]) => (
          <div
            key={name}
            className="grid gap-1 border-b border-border py-5 sm:grid-cols-[190px_1fr] sm:gap-4"
          >
            <dt className="text-[17px] font-semibold tracking-[-0.01em]">{name}</dt>
            <dd className="text-[15.5px] text-fg-muted">{text}</dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}

function faqItems(): readonly [string, string][] {
  return [
    [
      'Is AlgoTrade a broker? Where does my money go?',
      "No. AlgoTrade is a technology platform. Your money and shares stay with your own broker; AlgoTrade only sends orders you authorise, through the broker's official API.",
    ],
    [
      'Can AlgoTrade guarantee profits or a win rate?',
      "No one can, and regulators don't allow platforms to promise it. AlgoTrade gives you a disciplined process: a plan for every trade and strict risk control.",
    ],
    ["What's available today, and what's coming soon?", availabilitySummary().faq],
    [
      'Why do I log in to my broker every day?',
      "Indian brokers end API sessions every morning by design. One click from AlgoTrade opens your broker's login and reconnects for the day.",
    ],
    [
      'Do I need to code?',
      'No. Trade plans, risk rules and orders all work from forms. Python and an API for quants are on the roadmap.',
    ],
    [
      'Is automated trading allowed for retail traders in India?',
      "Yes, through registered brokers under SEBI's retail algo framework, which applies to all brokers from 1 April 2026.",
    ],
    [
      'What does AlgoTrade store about me?',
      'Your email, a password hash, encrypted broker credentials and the sessions you are signed in with. Never your broker password.',
    ],
  ];
}

export function FaqSection() {
  return (
    <Band id="faq" alt>
      <SectionHeading title="Questions, answered." center />
      <div className="mx-auto mt-10 max-w-[880px] border-t border-border">
        {faqItems().map(([q, a], i) => (
          <details key={q} open={i === 0} className="group border-b border-border">
            <summary className="relative cursor-pointer list-none py-5.5 pr-11 text-lg font-semibold tracking-[-0.015em] [&::-webkit-details-marker]:hidden">
              {q}
              <span
                aria-hidden
                className="absolute top-4 right-1 text-[28px] font-light text-fg-subtle group-open:hidden"
              >
                +
              </span>
              <span
                aria-hidden
                className="absolute top-4 right-1 hidden text-[28px] font-light text-fg-subtle group-open:inline"
              >
                −
              </span>
            </summary>
            <p className="mb-5.5 max-w-[72ch] text-fg-muted">{a}</p>
          </details>
        ))}
      </div>
    </Band>
  );
}

export function StartSection({ signedIn }: { signedIn: boolean }) {
  return (
    <Band id="start">
      <div className="relative overflow-hidden rounded-[28px] bg-bg px-[clamp(20px,5vw,64px)] py-[clamp(40px,6vw,80px)] text-center scheme-dark">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-[10%] -top-[40%] h-[420px] bg-[radial-gradient(ellipse,#2b5cff66,transparent_65%)]"
        />
        <div className="relative">
          <h2 className="mx-auto max-w-[17ch] text-[clamp(2rem,4.4vw,3.25rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance">
            Start with paper. Go live with discipline.
          </h2>
          <p className="mx-auto mt-4 mb-7 max-w-[54ch] text-lg text-fg-muted">
            {signedIn
              ? 'Your terminal is ready. Connect your broker to trade live, or keep practising on paper.'
              : 'Create a free account and practise on paper under your own risk rules before real money is involved.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button
              asChild
              className={cn(pillButton, 'bg-[#2b5cff] text-white hover:bg-[#1d44d6]')}
            >
              <Link href={signedIn ? '/app/trading' : '/signup'}>
                {signedIn ? 'Open terminal' : 'Create free account'} <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="secondary" className={cn(pillButton, 'bg-surface')}>
              <Link href={signedIn ? '/app/settings/brokers' : '/login'}>
                {signedIn ? 'Connect a broker' : 'Sign in'}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </Band>
  );
}
