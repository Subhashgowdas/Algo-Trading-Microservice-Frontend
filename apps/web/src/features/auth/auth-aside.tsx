'use client';

import { cn } from '@algotrade/ui/cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type CSSProperties, type ReactNode, useState } from 'react';

import { Logo } from '@/features/brand/logo';
import { UPCOMING_BROKERS } from '@/features/brokers/broker-directory';
import { type ModuleId, moduleById, STATUS_LABEL, type Status } from '@/features/marketing/modules';

/**
 * The brand panel beside every sign-in screen: five slides about the product. Each slide's status
 * pill comes from the module registry (features/marketing/modules.ts), so it never promises more
 * than the home page does.
 *
 * Auto-advance is driven by the active dot's 6 s fill animation (globals.css): it pauses on hover
 * and keyboard focus, and with reduced motion there is no animation and so no auto-advance.
 */
interface Slide {
  kicker: string;
  title: string;
  body: string;
  /** The status shown on the slide: its module's, or none for a mix of modules. */
  module?: ModuleId;
  visual: () => ReactNode;
  /** Where the background glow sits (percent of the panel). */
  glow: [number, number];
}

const SLIDES: readonly Slide[] = [
  {
    kicker: 'Risk engine',
    title: 'Trade like a desk. Not like a hunch.',
    body: 'Position size, loss limits and cooling-off checked before every order, with a kill switch for the day.',
    module: 'risk',
    visual: RiskVisual,
    glow: [20, 10],
  },
  {
    kicker: 'Multi-broker execution',
    title: 'One ticket. Every broker.',
    body: 'Orders go to your own broker account, through the same checks whichever broker you use.',
    module: 'execution',
    visual: BrokerVisual,
    glow: [80, 20],
  },
  {
    kicker: 'Paper trading',
    title: 'Practise on live prices. Go live when ready.',
    body: 'Run the same plan on paper first, with a separate account and its own rules.',
    module: 'paper',
    visual: PaperVisual,
    glow: [30, 70],
  },
  {
    kicker: 'Compliance engine',
    title: 'Regulation, built into every order.',
    body: 'SEBI, exchange and broker rules such as algo IDs and order-rate limits, on every order.',
    module: 'compliance',
    visual: ComplianceVisual,
    glow: [75, 65],
  },
  {
    kicker: 'On the roadmap',
    title: 'Research to order, in one place.',
    body: 'Quant lab, screeners and news, next to the order ticket.',
    visual: RoadmapVisual,
    glow: [50, 35],
  },
];

export function AuthAside() {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const slide = SLIDES[index]!;
  const status = slide.module ? moduleById(slide.module).status : undefined;
  const go = (to: number) => setIndex((to + SLIDES.length) % SLIDES.length);
  const Visual = slide.visual;

  return (
    <aside
      aria-roledescription="carousel"
      aria-label="About AlgoTrade"
      data-paused={hovered || focused ? '' : undefined}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      className="relative hidden overflow-hidden bg-[#080b12] p-10 scheme-dark lg:flex lg:flex-col xl:p-12"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute size-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent)_30%,transparent),transparent_65%)] transition-[left,top] duration-[1400ms] ease-out motion-reduce:transition-none"
        style={{ left: `${slide.glow[0]}%`, top: `${slide.glow[1]}%` }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_80%_60%_at_50%_40%,#000_20%,transparent_75%)] bg-[size:48px_48px] opacity-40"
      />

      <Logo className="relative w-fit" />

      <div
        key={index}
        role="group"
        aria-roledescription="slide"
        aria-label={`${index + 1} of ${SLIDES.length}: ${slide.kicker}`}
        aria-live={hovered || focused ? 'polite' : 'off'}
        className="relative my-auto grid gap-8 py-10"
      >
        <div className="auth-enter" style={{ '--i': 0 } as CSSProperties}>
          <Visual />
        </div>
        <div className="grid gap-3">
          <p
            className="auth-enter flex items-center gap-2 text-[13px] font-medium text-fg-muted"
            style={{ '--i': 1 } as CSSProperties}
          >
            {slide.kicker}
            {status ? <StatusPill status={status} /> : null}
          </p>
          <h2
            className="auth-enter max-w-[30rem] text-[34px] leading-[1.12] font-semibold tracking-[-0.035em] text-balance"
            style={{ '--i': 2 } as CSSProperties}
          >
            {slide.title}
          </h2>
          <p
            className="auth-enter max-w-[28rem] text-[15px] text-fg-muted"
            style={{ '--i': 3 } as CSSProperties}
          >
            {slide.body}
          </p>
        </div>
      </div>

      <div className="relative flex items-center justify-between gap-4">
        <div className="flex items-center gap-2" role="group" aria-label="Choose a slide">
          {SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => go(i)}
              aria-label={`Slide ${i + 1}: ${s.kicker}`}
              aria-current={i === index ? 'true' : undefined}
              className="group grid h-11 place-items-center"
            >
              <span
                className={cn(
                  'relative block h-1.5 overflow-hidden rounded-full bg-white/20 transition-[width] duration-300 motion-reduce:transition-none',
                  i === index ? 'w-10' : 'w-1.5 group-hover:bg-white/40',
                )}
              >
                {i === index ? (
                  <span
                    key={index}
                    className="auth-progress absolute inset-0 rounded-full bg-white"
                    onAnimationEnd={() => go(index + 1)}
                  />
                ) : null}
              </span>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <ArrowButton label="Previous slide" onClick={() => go(index - 1)}>
            <ChevronLeft className="size-5" aria-hidden />
          </ArrowButton>
          <ArrowButton label="Next slide" onClick={() => go(index + 1)}>
            <ChevronRight className="size-5" aria-hidden />
          </ArrowButton>
        </div>
      </div>
      <p className="relative mt-6 text-xs text-fg-subtle">
        Investments in the securities market are subject to market risks. AlgoTrade is a technology
        platform, not a broker or adviser.
      </p>
    </aside>
  );
}

function ArrowButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-11 place-items-center rounded-full border border-white/15 text-fg-muted transition-colors hover:border-white/30 hover:text-fg"
    >
      {children}
    </button>
  );
}

const PILL: Record<Status, string> = {
  live: 'bg-up/15 text-up',
  beta: 'bg-accent/15 text-accent',
  soon: 'bg-warn/15 text-warn',
  planned: 'bg-white/10 text-fg-muted',
};

function StatusPill({ status }: { status: Status }) {
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', PILL[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

// ---------------------------------------------------------------- slide visuals (decorative)

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'max-w-[26rem] rounded-2xl border border-border bg-surface/90 p-5 shadow-2xl shadow-black/40 backdrop-blur',
        className,
      )}
    >
      {children}
    </div>
  );
}

function RiskVisual() {
  const rows = [
    ['Position size', '2% of capital'],
    ['Max open trades', '3 of 5'],
    ['Cooling-off', 'Not active'],
  ];
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between text-sm">
        <span className="font-medium">Pre-trade risk check</span>
        <span className="rounded-full bg-up/15 px-2 py-0.5 text-xs font-semibold text-up">
          Passed
        </span>
      </div>
      <ul className="grid gap-2.5 text-[13px]">
        {rows.map(([label, value], i) => (
          <li
            key={label}
            className="auth-enter flex justify-between"
            style={{ '--i': i + 1 } as CSSProperties}
          >
            <span className="text-fg-muted">{label}</span>
            <span className="font-mono">{value}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid gap-1.5 text-[13px]">
        <div className="flex justify-between">
          <span className="text-fg-muted">Daily loss used</span>
          <span className="font-mono">38%</span>
        </div>
        <div className="h-2 rounded-full bg-surface-2">
          <div className="auth-grow h-full w-[38%] rounded-full bg-warn" />
        </div>
      </div>
    </Card>
  );
}

function BrokerVisual() {
  const brokers: { name: string; note: string; live?: boolean }[] = [
    { name: 'Zerodha', note: 'Kite Connect', live: true },
    ...UPCOMING_BROKERS.slice(0, 3).map((name) => ({ name, note: 'Coming soon' })),
  ];
  return (
    <Card>
      <p className="mb-3 text-sm font-medium">Brokers</p>
      <ul className="grid gap-2">
        {brokers.map((b, i) => (
          <li
            key={b.name}
            className="auth-enter flex items-center justify-between rounded-lg border border-border px-3 py-2 text-[13px]"
            style={{ '--i': i + 1 } as CSSProperties}
          >
            <span className="flex items-center gap-2.5">
              <span
                className={cn(
                  'size-2 rounded-full',
                  b.live ? 'auth-pulse bg-up' : 'bg-fg-subtle/50',
                )}
              />
              {b.name}
            </span>
            <span className={b.live ? 'text-fg-muted' : 'text-fg-subtle'}>{b.note}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PaperVisual() {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-medium">Equity</span>
        <span className="flex rounded-full bg-surface-2 p-0.5 text-xs font-semibold">
          <span className="rounded-full bg-accent px-3 py-1 text-accent-fg">Paper</span>
          <span className="px-3 py-1 text-fg-muted">Live</span>
        </span>
      </div>
      <svg viewBox="0 0 300 90" className="h-24 w-full" preserveAspectRatio="none">
        <path
          d="M0 70 L30 64 L60 68 L90 52 L120 56 L150 40 L180 46 L210 30 L240 34 L270 18 L300 22"
          pathLength={1}
          fill="none"
          className="auth-draw stroke-up"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="mt-2 flex justify-between text-[13px]">
        <span className="text-fg-muted">Paper account</span>
        <span className="font-mono text-up">+4.2%</span>
      </div>
    </Card>
  );
}

function ComplianceVisual() {
  const chips = ['Algo ID tagged', 'Order-rate limit', 'Price band', 'Lot size', 'Static IP'];
  return (
    <Card>
      <p className="mb-3 text-sm font-medium">Order checks</p>
      <div className="flex flex-wrap gap-2">
        {chips.map((chip, i) => (
          <span
            key={chip}
            className="auth-enter rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[13px]"
            style={{ '--i': i + 1 } as CSSProperties}
          >
            {chip}
          </span>
        ))}
      </div>
    </Card>
  );
}

function RoadmapVisual() {
  const items: ModuleId[] = ['quant', 'screeners', 'news'];
  return (
    <div aria-hidden className="grid max-w-[26rem] gap-3">
      {items.map((id, i) => {
        const m = moduleById(id);
        return (
          <div
            key={id}
            className="auth-enter rounded-2xl border border-border bg-surface/90 p-4"
            style={{ '--i': i + 1 } as CSSProperties}
          >
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="font-medium">{m.title}</span>
              <StatusPill status={m.status} />
            </div>
            <div className="grid gap-2">
              <div className="auth-shimmer h-2.5 w-4/5 rounded-full" />
              <div className="auth-shimmer h-2.5 w-3/5 rounded-full" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
