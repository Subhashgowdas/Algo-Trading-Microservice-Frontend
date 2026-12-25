import { cn } from '@algotrade/ui/cn';
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  ChartCandlestick,
  FileCheck2,
  Filter,
  GitBranch,
  type LucideIcon,
  Newspaper,
  ScrollText,
  ShieldCheck,
  Waves,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { UPCOMING_BROKERS } from '@/features/brokers/broker-directory';

import { isUsable, MODULES, moduleById, type ModuleId } from './modules';
import { StatusPill } from './ui';

/**
 * The bento grid of product modules. Text and status come from modules.ts; this file only adds
 * an icon and a small sample visual per module (TypeScript insists on one for every module).
 */

const ICONS = {
  risk: ShieldCheck,
  execution: ArrowRight,
  paper: ScrollText,
  terminal: ChartCandlestick,
  compliance: FileCheck2,
  quant: Waves,
  screeners: Filter,
  news: Newspaper,
  research: BarChart3,
  strategies: GitBranch,
  alerts: Bell,
  journal: BookOpen,
} satisfies Record<ModuleId, LucideIcon>;

const SPAN = { 2: 'lg:col-span-2', 3: 'lg:col-span-3', 4: 'lg:col-span-4' } as const;

function Mini({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-bg text-[13px]">
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2.5 px-3 py-2">
      <span className="text-fg-muted">{label}</span>
      {children}
    </div>
  );
}

function Chips({ items, first = false }: { items: readonly string[]; first?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, i) => (
        <span
          key={item}
          className={cn(
            'rounded-full border border-border bg-bg px-2.5 py-0.5 text-[12.5px] text-fg-muted',
            first && i === 0 && 'border-transparent bg-accent/12 text-accent',
          )}
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function Notices({ items }: { items: readonly [string, string][] }) {
  return (
    <div className="grid gap-1.5">
      {items.map(([tone, text]) => (
        <div
          key={text}
          className="flex items-center gap-2.5 rounded-[10px] border border-border bg-bg px-3 py-2 text-[13px]"
        >
          <i className={cn('size-2 flex-none rounded-full', tone)} />
          {text}
        </div>
      ))}
    </div>
  );
}

/** A rising sample equity line. */
function EquityLine() {
  let d = 'M0 74';
  for (let i = 1, v = 74; i <= 40; i++) {
    v = 74 - i * (56 / 40) + Math.sin(i * 0.7 + 3) * 6 + (((i * 21) % 7) - 3) * 1.4;
    v = Math.max(8, Math.min(84, v));
    d += ` L${((i * 300) / 40).toFixed(1)} ${v.toFixed(1)}`;
  }
  return (
    <svg viewBox="0 0 300 90" preserveAspectRatio="none" className="block h-[90px] w-full">
      <path d={d} fill="none" className="stroke-accent" strokeWidth="2" />
    </svg>
  );
}

/** Six weeks of sample trading days: green good days, red bad ones. */
function Heatmap() {
  return (
    <div className="grid grid-cols-14 gap-1">
      {Array.from({ length: 42 }, (_, i) => {
        const v = (i * 37 + 11) % 10;
        const tone = v > 7 ? 'bg-up' : v > 5 ? 'bg-up/45' : v < 2 ? 'bg-down/60' : 'bg-surface-2';
        return <i key={i} className={cn('aspect-square rounded-[3px]', tone)} />;
      })}
    </div>
  );
}

const VISUALS = {
  risk: (
    <Mini>
      <Row label="Risk per trade">
        <span className="font-semibold text-up">✓ 0.31% of 1%</span>
      </Row>
      <Row label="Open positions">
        <span className="font-semibold text-up">✓ 2 of 5</span>
      </Row>
      <div className="px-3 py-2">
        <p className="flex justify-between">
          <span className="text-fg-muted">Daily loss used</span>
          <b className="num font-mono">38%</b>
        </p>
        <div className="mt-1.5 h-2 overflow-hidden rounded bg-surface-2">
          <i className="block h-full w-[38%] rounded bg-warn" />
        </div>
      </div>
    </Mini>
  ),
  execution: (
    <Mini>
      <Row label="Zerodha">
        <StatusPill status={moduleById('execution').status} />
      </Row>
      {UPCOMING_BROKERS.slice(0, 2).map((name) => (
        <Row key={name} label={name}>
          <StatusPill status="soon" label="Soon" />
        </Row>
      ))}
    </Mini>
  ),
  paper: <Chips first items={['Paper', 'Live', '₹10,00,000 virtual']} />,
  terminal: <Chips items={['Watchlists', 'GTT', 'Baskets', 'Kill switch']} />,
  compliance: <Chips items={['Algo ID', 'Order-rate limits', 'Static IP', 'Audit']} />,
  quant: <EquityLine />,
  screeners: (
    <>
      <Chips items={['Close > 20D high', 'RSI 55–70', 'Vol > 1.5×']} />
      <p className="mt-2.5 text-2xl font-semibold tracking-[-0.03em]">
        14 <span className="text-sm font-normal tracking-normal text-fg-subtle">matches</span>
      </p>
    </>
  ),
  news: (
    <Notices
      items={[
        ['bg-up', 'INFY wins multi-year bank deal'],
        ['bg-down', 'Crude up 2%; OMCs under pressure'],
      ]}
    />
  ),
  research: (
    <div className="flex h-20 items-end gap-2">
      {[40, 55, 48, 70, 88].map((h, i) => (
        <i
          key={h}
          style={{ height: `${h}%` }}
          className={cn('flex-1 rounded-t-[5px]', i === 4 ? 'bg-accent' : 'bg-accent/15')}
        />
      ))}
    </div>
  ),
  strategies: (
    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[12.5px] font-medium">
      <span className="rounded-[9px] border border-border bg-bg px-2.5 py-1.5">
        IF close &gt; high₂₀
      </span>
      <em className="text-fg-subtle not-italic">+</em>
      <span className="rounded-[9px] border border-border bg-bg px-2.5 py-1.5">vol &gt; 1.5×</span>
      <em className="text-fg-subtle not-italic">→</em>
      <span className="rounded-[9px] bg-accent/12 px-2.5 py-1.5 text-accent">BUY 1% risk</span>
    </div>
  ),
  alerts: (
    <Notices
      items={[
        ['bg-accent', 'RELIANCE breakout · tap to confirm'],
        ['bg-warn', 'Pause after loss · 6 min left'],
        ['bg-up', 'INFY filled 15 @ 1,880.05'],
      ]}
    />
  ),
  journal: <Heatmap />,
} satisfies Record<ModuleId, ReactNode>;

export function PlatformGrid() {
  return (
    <ul className="mt-13 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-6">
      {MODULES.map((m) => {
        const Icon = ICONS[m.id];
        const usable = isUsable(m.status);
        return (
          <li
            key={m.id}
            className={cn(
              'flex flex-col gap-1.5 overflow-hidden rounded-[18px] border border-border bg-surface p-6',
              SPAN[m.span],
            )}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2.5">
              <span className="grid size-[38px] place-items-center rounded-[11px] bg-accent/12 text-accent">
                <Icon className="size-5" strokeWidth={1.8} aria-hidden />
              </span>
              <StatusPill status={m.status} />
            </div>
            <h3 className="text-[19px] leading-[1.3] font-semibold tracking-[-0.01em]">
              {m.title}
            </h3>
            <p className="text-[15px] text-fg-muted">{m.body}</p>
            {/* Sample visual: decorative; faded for modules that do not exist yet. */}
            <div aria-hidden className={cn('mt-auto pt-4.5', !usable && 'opacity-70')}>
              {VISUALS[m.id]}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
