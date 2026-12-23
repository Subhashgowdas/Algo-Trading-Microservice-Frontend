import { cn } from '@algotrade/ui/cn';
import {
  Bell,
  BookOpen,
  ChartCandlestick,
  Filter,
  LayoutGrid,
  type LucideIcon,
  Settings,
  ShieldCheck,
  Waves,
} from 'lucide-react';

/**
 * The trading workspace as an illustration for the home page: static, decorative, sample values
 * only. Rendered on the server with no client JavaScript; hidden from screen readers (the
 * figure has a text alternative).
 */

const WATCHLIST: readonly [string, string, number][] = [
  ['NIFTY 50', '24,318.65', 0.42],
  ['RELIANCE', '1,284.60', 0.81],
  ['HDFCBANK', '1,732.15', -0.22],
  ['INFY', '1,912.40', 1.14],
  ['TCS', '4,105.00', 0.35],
  ['ICICIBANK', '1,298.75', -0.47],
  ['SBIN', '812.30', 0.12],
  ['BHARTIARTL', '1,642.80', 0.54],
  ['LT', '3,604.90', -0.65],
];

const RAIL: readonly LucideIcon[] = [
  LayoutGrid,
  ChartCandlestick,
  Filter,
  Waves,
  ShieldCheck,
  Bell,
  BookOpen,
];

const POSITIONS = [
  {
    symbol: 'RELIANCE',
    qty: 20,
    avg: '1,271.20',
    ltp: '1,284.60',
    pnl: '+268.00',
    stop: '1,258.00',
    plan: 'Breakout',
  },
  {
    symbol: 'INFY',
    qty: 15,
    avg: '1,880.05',
    ltp: '1,912.40',
    pnl: '+485.25',
    stop: '1,866.00',
    plan: 'Pullback',
  },
] as const;

interface Candle {
  x: number;
  up: boolean;
  high: number;
  low: number;
  top: number;
  height: number;
}

/** A deterministic sample price series (same output every render, so no hydration concerns). */
function buildChart() {
  const y = (price: number) => Math.round((285 - ((price - 1245) / 50) * 270) * 10) / 10;
  const candles: Candle[] = [];
  const closes: [number, number][] = [];
  let open = 1262;
  for (let i = 0, x = 12; i < 36; i++, x += 16) {
    const close = open + Math.sin(i * 0.65) * 3.6 + 0.75 + (((i * 37) % 7) - 3) * 0.9;
    candles.push({
      x,
      up: close >= open,
      high: y(Math.max(open, close) + 2 + (i % 3)),
      low: y(Math.min(open, close) - 2 - (i % 4)),
      top: Math.min(y(open), y(close)),
      height: Math.max(1.5, Math.abs(y(open) - y(close))),
    });
    closes.push([x + 5, close]);
    open = close;
  }
  const ema = (n: number) => {
    const k = 2 / (n + 1);
    let e = closes[0]?.[1] ?? open;
    return closes
      .map(([x, close], i) => {
        e = close * k + e * (1 - k);
        return `${i ? 'L' : 'M'}${x} ${y(e)}`;
      })
      .join('');
  };
  return { candles, fast: ema(8), slow: ema(20), stop: y(1268.5), entry: y(1284) };
}

const CHART = buildChart();

function Tag({ tone, children }: { tone: 'up' | 'warn' | 'accent'; children: string }) {
  const tones = {
    up: 'bg-up/15 text-up',
    warn: 'bg-warn/15 text-warn',
    accent: 'bg-accent/15 text-accent',
  };
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11.5px] font-medium whitespace-nowrap',
        tones[tone],
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="mb-1 text-[10.5px] text-fg-subtle">{label}</p>
      <p className="num flex h-8 items-center rounded-md border border-border bg-surface px-2.5 font-mono">
        {value}
      </p>
    </div>
  );
}

function FloatCard({
  className,
  icon,
  iconClass,
  title,
  rows,
}: {
  className: string;
  icon: string;
  iconClass: string;
  title: string;
  rows: readonly [string, string][];
}) {
  return (
    <div
      className={cn(
        'bob absolute z-[3] hidden w-[250px] rounded-[14px] border border-border bg-surface/90 px-4 py-3.5 text-left text-[13.5px] shadow-[0_20px_50px_-20px_#0a133866] backdrop-blur-md min-[900px]:block',
        className,
      )}
    >
      <p className="mb-1.5 flex items-center gap-2 font-semibold">
        <span className={cn('grid size-[26px] place-items-center rounded-lg', iconClass)}>
          {icon}
        </span>
        {title}
      </p>
      {rows.map(([label, value]) => (
        <p key={label} className="flex justify-between py-0.5 text-fg-muted">
          {label}
          <b className="num font-mono text-[13px] font-medium text-fg">{value}</b>
        </p>
      ))}
    </div>
  );
}

export function HeroPreview() {
  return (
    <figure className="relative mx-auto mt-16 max-w-[1180px]">
      <figcaption className="sr-only">
        Illustration of the AlgoTrade trading workspace with sample data: a watchlist, a price
        chart, an order ticket showing pre-trade risk checks, and open positions with stops held at
        the broker.
      </figcaption>

      <div aria-hidden>
        <FloatCard
          className="top-[90px] left-2.5 min-[1260px]:-left-9"
          icon="✓"
          iconClass="bg-up/15 text-up"
          title="Risk check passed"
          rows={[
            ['Rules checked', '7 / 7'],
            ['Risk on trade', '₹310 · 0.31%'],
          ]}
        />
        <FloatCard
          className="top-10 right-2.5 [animation-delay:-2s] min-[1260px]:-right-9"
          icon="↗"
          iconClass="bg-accent/15 text-accent"
          title="Trade plan · Breakout"
          rows={[
            ['RELIANCE', 'Long 20'],
            ['Reward : risk', '2.0'],
          ]}
        />
        <FloatCard
          className="right-10 bottom-10 [animation-delay:-4s]"
          icon="⚡"
          iconClass="bg-warn/15 text-warn"
          title="Order filled at broker"
          rows={[
            ['Fill', '1,284.00'],
            ['Stop placed', '1,268.50'],
          ]}
        />

        <div className="overflow-hidden rounded-t-2xl border border-b-0 border-border bg-bg text-left scheme-dark shadow-[0_40px_120px_-40px_#0b1a5acc]">
          <div className="grid min-w-[1100px] grid-cols-[56px_260px_1fr_290px] text-[12.5px] leading-[1.4]">
            {/* Title bar */}
            <div className="col-span-full flex h-[46px] items-center gap-2.5 border-b border-border bg-surface px-3.5">
              <span className="mr-2 flex gap-1.5">
                <i className="size-2.5 rounded-full bg-border-strong" />
                <i className="size-2.5 rounded-full bg-border-strong" />
                <i className="size-2.5 rounded-full bg-border-strong" />
              </span>
              <span className="flex h-[30px] w-80 items-center gap-2 rounded-lg border border-border px-2.5 text-fg-subtle">
                Search symbols and actions
                <span className="num ml-auto font-mono">⌘K</span>
              </span>
              <span className="flex-1" />
              <Tag tone="accent">Paper</Tag>
              <Tag tone="up">NSE open</Tag>
              <Tag tone="up">Zerodha</Tag>
              <Tag tone="warn">Day risk 38%</Tag>
              <span className="flex h-7 items-center rounded-md border border-down/40 bg-down/15 px-3 text-[11.5px] font-semibold text-down">
                ■ Kill switch
              </span>
            </div>

            {/* Rail */}
            <div className="flex flex-col items-center gap-1.5 border-r border-border bg-surface py-2.5">
              {RAIL.map((Icon, i) => (
                <span
                  key={i}
                  className={cn(
                    'grid size-9 place-items-center rounded-[9px] text-fg-subtle',
                    i === 1 && 'bg-accent/15 text-accent',
                  )}
                >
                  <Icon className="size-[18px]" strokeWidth={1.8} />
                </span>
              ))}
              <span className="mt-auto grid size-9 place-items-center text-fg-subtle">
                <Settings className="size-[18px]" strokeWidth={1.8} />
              </span>
            </div>

            {/* Watchlist */}
            <div className="border-r border-border">
              <PanelHead title="Watchlist" aside="9 symbols" />
              <table className="w-full border-collapse">
                <tbody>
                  {WATCHLIST.map(([symbol, price, change], i) => (
                    <tr key={symbol} className={i === 1 ? 'bg-accent/10' : undefined}>
                      <td className="h-[31px] border-b border-border/60 px-3">{symbol}</td>
                      <td className="num border-b border-border/60 px-3 text-right font-mono">
                        {price}
                      </td>
                      <td
                        className={cn(
                          'num border-b border-border/60 px-3 text-right font-mono',
                          change >= 0 ? 'text-up' : 'text-down',
                        )}
                      >
                        {change >= 0 ? '+' : ''}
                        {change.toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Chart */}
            <div className="border-r border-border">
              <div className="flex h-[34px] items-center gap-2.5 border-b border-border px-3 text-[11.5px] font-medium text-fg-muted">
                <b className="font-semibold text-fg">RELIANCE</b>
                <span className="num font-mono text-fg">1,284.60</span>
                <span className="num font-mono text-up">+0.81%</span>
                <span className="flex-1" />
                1m 5m <b className="text-fg">15m</b> 1h 1D
              </div>
              <div className="flex gap-3.5 border-b border-border/60 px-3 py-1.5 text-[11px] text-fg-subtle">
                <span>
                  <b className="font-medium text-warn">━</b> EMA 8
                </span>
                <span>
                  <b className="font-medium text-sky-400">━</b> EMA 20
                </span>
                <span>
                  RSI <b className="num font-mono font-medium text-fg">61.4</b>
                </span>
              </div>
              <svg
                viewBox="0 0 600 300"
                preserveAspectRatio="none"
                className="block h-[300px] w-full"
              >
                {[0, 1, 2, 3, 4].map((k) => (
                  <line
                    key={k}
                    x1="0"
                    x2="600"
                    y1={20 + k * 60}
                    y2={20 + k * 60}
                    className="stroke-border/60"
                  />
                ))}
                {CHART.candles.map((c) => (
                  <g key={c.x} className={c.up ? 'text-up' : 'text-down'}>
                    <line x1={c.x + 5} x2={c.x + 5} y1={c.high} y2={c.low} stroke="currentColor" />
                    <rect
                      x={c.x}
                      y={c.top}
                      width="10"
                      height={c.height}
                      rx="1"
                      fill="currentColor"
                    />
                  </g>
                ))}
                <path d={CHART.fast} fill="none" className="stroke-warn" strokeWidth="1.6" />
                <path d={CHART.slow} fill="none" className="stroke-sky-400" strokeWidth="1.6" />
                <line
                  x1="0"
                  x2="600"
                  y1={CHART.stop}
                  y2={CHART.stop}
                  className="stroke-down"
                  strokeDasharray="4 4"
                  opacity=".7"
                />
                <line
                  x1="0"
                  x2="600"
                  y1={CHART.entry}
                  y2={CHART.entry}
                  className="stroke-accent"
                  strokeDasharray="4 4"
                />
              </svg>
            </div>

            {/* Order ticket */}
            <div>
              <PanelHead title="Order" />
              <div className="grid gap-2.5 p-3">
                <div className="grid grid-cols-2 rounded-lg bg-surface-2 p-[3px] text-center font-semibold">
                  <span className="rounded-md bg-up/15 py-1.5 text-up">Buy</span>
                  <span className="py-1.5 text-fg-subtle">Sell</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Quantity" value="20" />
                  <Field label="Limit" value="1,284.00" />
                  <Field label="Stop loss" value="1,268.50" />
                  <Field label="Target" value="1,315.00" />
                </div>
                <div className="grid gap-1.5 rounded-[9px] border border-border bg-surface px-3 py-2.5 text-fg-muted">
                  {(
                    [
                      ['Risk on trade', '₹310', ''],
                      ['Reward : risk', '2.0', 'text-up'],
                      ['Pre-trade checks', '7/7', 'text-up'],
                    ] as const
                  ).map(([label, value, tone]) => (
                    <p key={label} className="flex justify-between">
                      {label}
                      <b className={cn('num font-mono font-medium text-fg', tone)}>{value}</b>
                    </p>
                  ))}
                </div>
                <span className="grid h-[38px] place-items-center rounded-[9px] bg-[#2b5cff] font-semibold text-white">
                  Buy 20 · Paper
                </span>
              </div>
            </div>

            {/* Positions */}
            <div className="col-start-2 col-end-[-1] border-t border-border">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="text-fg-subtle">
                    {['Position', 'Qty', 'Avg', 'LTP', 'P&L', 'Stop at broker', 'Plan'].map(
                      (h, i) => (
                        <th
                          key={h}
                          className={cn(
                            'h-[30px] border-b border-border px-3 text-left font-medium',
                            i > 0 && i < 5 && 'text-right',
                          )}
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {POSITIONS.map((p) => (
                    <tr
                      key={p.symbol}
                      className="[&>td]:h-[31px] [&>td]:border-b [&>td]:border-border/60 [&>td]:px-3"
                    >
                      <td>{p.symbol}</td>
                      <td className="num text-right font-mono">{p.qty}</td>
                      <td className="num text-right font-mono">{p.avg}</td>
                      <td className="num text-right font-mono">{p.ltp}</td>
                      <td className="num text-right font-mono text-up">{p.pnl}</td>
                      <td className="num font-mono">{p.stop}</td>
                      <td>{p.plan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}

function PanelHead({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="flex h-[34px] items-center gap-2.5 border-b border-border px-3 text-[11.5px] font-medium text-fg-muted">
      <b className="font-semibold text-fg">{title}</b>
      {aside ? <span className="ml-auto">{aside}</span> : null}
    </div>
  );
}
