/**
 * An illustration of the terminal for the landing page: static, decorative, sample values only
 * (hidden from screen readers; the caption says so).
 */
const CANDLES = [
  [40, 52, 36, 50],
  [50, 58, 47, 55],
  [55, 57, 44, 46],
  [46, 54, 43, 53],
  [53, 66, 52, 64],
  [64, 68, 58, 60],
  [60, 63, 55, 62],
  [62, 74, 61, 72],
  [72, 76, 66, 68],
  [68, 80, 67, 78],
  [78, 82, 73, 75],
  [75, 86, 74, 84],
  [84, 90, 80, 88],
  [88, 92, 83, 85],
  [85, 96, 84, 94],
] as const;

export function ProductPreview() {
  const w = 15 * 22;
  const y = (v: number) => 110 - v; // values 30..100 -> chart space
  return (
    <figure className="relative">
      <div
        aria-hidden
        className="absolute -inset-x-10 -inset-y-8 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_50%_40%,color-mix(in_oklch,var(--accent)_22%,transparent),transparent)] blur-2xl"
      />
      <div
        aria-hidden
        className="overflow-hidden rounded-xl border border-border-strong/60 bg-surface shadow-2xl shadow-black/40"
      >
        <div className="flex items-center gap-1.5 border-b border-border px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-down/70" />
          <span className="size-2.5 rounded-full bg-warn/70" />
          <span className="size-2.5 rounded-full bg-up/70" />
          <span className="ml-3 text-[11px] text-fg-subtle">AlgoTrade · Terminal</span>
          <span className="ml-auto flex items-center gap-1.5 text-[11px] text-up">
            <span className="size-1.5 animate-pulse rounded-full bg-up" /> Broker connected
          </span>
        </div>
        <div className="grid gap-px bg-border sm:grid-cols-[1.6fr_1fr]">
          <div className="bg-surface p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs text-fg-subtle">NIFTY 50 · 5m</p>
                <p className="num text-xl font-semibold">24,876.40</p>
              </div>
              <p className="num text-sm text-up">+182.35 (0.74%)</p>
            </div>
            <svg viewBox={`0 0 ${w} 90`} className="mt-3 h-36 w-full">
              {CANDLES.map(([open, high, low, close], i) => {
                const x = i * 22 + 11;
                const up = close >= open;
                return (
                  <g key={i} className={up ? 'text-up' : 'text-down'}>
                    <line
                      x1={x}
                      x2={x}
                      y1={y(high) - 20}
                      y2={y(low) - 20}
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                    <rect
                      x={x - 6}
                      width="12"
                      y={y(Math.max(open, close)) - 20}
                      height={Math.max(2, Math.abs(close - open))}
                      rx="1.5"
                      fill="currentColor"
                    />
                  </g>
                );
              })}
              <line
                x1="0"
                x2={w}
                y1={y(64) - 20}
                y2={y(64) - 20}
                stroke="var(--accent)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            </svg>
            <p className="mt-1 text-[11px] text-accent">— Opening range high · entry trigger</p>
          </div>
          <div className="grid content-start gap-3 bg-surface p-4">
            <div className="rounded-lg border border-border p-3">
              <p className="text-[11px] text-fg-subtle">Strategy</p>
              <p className="text-sm font-medium">Opening range breakout</p>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-up/15 px-2 py-0.5 text-[11px] text-up">
                <span className="size-1.5 rounded-full bg-up" /> Running
              </span>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-[11px] text-fg-subtle">Daily loss limit</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full w-1/4 rounded-full bg-warn" />
              </div>
              <p className="num mt-1.5 text-[11px] text-fg-muted">₹1,250 of ₹5,000 used</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-[11px] text-fg-subtle">Last order</p>
              <p className="num text-sm">
                <span className="text-up">BUY</span> 50 × NIFTY FUT
              </p>
              <p className="text-[11px] text-fg-subtle">Filled at your broker</p>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[11px] text-fg-subtle">
        Illustration with sample values
      </figcaption>
    </figure>
  );
}
