import { UPCOMING_BROKERS } from '@/features/brokers/broker-directory';

/**
 * What the public pages say about each part of the product, and how far along it is. Every status
 * on the home page (platform grid, roadmap, lifecycle, banner, FAQ) is derived from this file, so
 * when the backend ships a module, change its status here and the whole page follows.
 *
 * - live: built in the backend and usable today
 * - beta: built, but not yet proven end to end (e.g. live orders before the first real test)
 * - soon: next on the roadmap, nothing to use yet
 * - planned: later on the roadmap
 */
export type Status = 'live' | 'beta' | 'soon' | 'planned';

export const STATUS_LABEL: Record<Status, string> = {
  live: 'Available',
  beta: 'Beta',
  soon: 'Coming soon',
  planned: 'Planned',
};

export const isUsable = (status: Status): boolean => status === 'live' || status === 'beta';

export type ModuleId =
  | 'risk'
  | 'execution'
  | 'paper'
  | 'terminal'
  | 'compliance'
  | 'quant'
  | 'screeners'
  | 'news'
  | 'research'
  | 'strategies'
  | 'alerts'
  | 'journal';

export interface ProductModule {
  id: ModuleId;
  title: string;
  /** Lower-case name for running text ("Now available: risk engine, …"). */
  short: string;
  body: string;
  status: Status;
  /** Width in the six-column platform grid on wide screens. */
  span: 2 | 3 | 4;
}

export const MODULES: readonly ProductModule[] = [
  {
    id: 'risk',
    title: 'Risk engine',
    short: 'risk engine',
    body: 'Position sizing, daily and weekly loss limits, cooling-off after losses and a kill switch, checked before every order.',
    status: 'live',
    span: 3,
  },
  {
    id: 'execution',
    title: 'Broker execution',
    short: 'Zerodha execution',
    body: 'Orders go to your own Zerodha account with the stop and target placed at the broker, plus GTT and baskets.',
    status: 'beta',
    span: 3,
  },
  {
    id: 'paper',
    title: 'Paper trading',
    short: 'paper trading',
    body: 'Practise with ₹10,00,000 of virtual money under exactly the rules that apply to real money.',
    status: 'live',
    span: 2,
  },
  {
    id: 'terminal',
    title: 'Trading terminal',
    short: 'trading terminal',
    body: 'Watchlists, the order ticket, positions, GTT and baskets in one fast workspace.',
    status: 'live',
    span: 2,
  },
  {
    id: 'compliance',
    title: 'Compliance engine',
    short: 'compliance engine',
    body: 'SEBI, exchange and broker rules such as algo IDs and order-rate limits, enforced on every order.',
    status: 'soon',
    span: 2,
  },
  {
    id: 'quant',
    title: 'Quant lab',
    short: 'quant lab',
    body: 'Backtest with costs and slippage, run walk-forward and Monte Carlo tests, or work in Python notebooks.',
    status: 'planned',
    span: 4,
  },
  {
    id: 'screeners',
    title: 'Screeners',
    short: 'screeners',
    body: 'Scan the whole market on technical and fundamental filters, live.',
    status: 'soon',
    span: 2,
  },
  {
    id: 'news',
    title: 'News & sentiment',
    short: 'market news',
    body: 'Real-time news linked to your watchlist, scored for sentiment.',
    status: 'soon',
    span: 2,
  },
  {
    id: 'research',
    title: 'Fundamental research',
    short: 'fundamental research',
    body: 'Financials, ratios, peers and shareholding for every listed company.',
    status: 'planned',
    span: 2,
  },
  {
    id: 'strategies',
    title: 'Strategy builder',
    short: 'strategy builder',
    body: 'Write entries, exits and sizing as rules, with no code needed.',
    status: 'soon',
    span: 2,
  },
  {
    id: 'alerts',
    title: 'Alerts & automation',
    short: 'alerts',
    body: 'Price, indicator and strategy alerts by app, email or webhook, with one-tap confirm or full automation.',
    status: 'soon',
    span: 3,
  },
  {
    id: 'journal',
    title: 'Journal & analytics',
    short: 'trade journal',
    body: 'An automatic trade journal that shows which setups, times and habits help or hurt you.',
    status: 'planned',
    span: 3,
  },
];

const BY_ID = new Map(MODULES.map((m) => [m.id, m]));

export function moduleById(id: ModuleId): ProductModule {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown module ${id}`);
  return found;
}

/**
 * The overall status of something that needs several modules: usable only when all of them are.
 * Otherwise the furthest-off one wins, so a step never looks closer than its slowest part.
 */
export function combinedStatus(ids: readonly ModuleId[]): Status {
  const order: Status[] = ['live', 'beta', 'soon', 'planned'];
  return ids
    .map((id) => moduleById(id).status)
    .reduce<Status>((worst, s) => (order.indexOf(s) > order.indexOf(worst) ? s : worst), 'live');
}

/** Roadmap items that are not modules of their own. */
const ROADMAP_EXTRAS: readonly { title: string; status: Status }[] = [
  { title: 'Kill switch', status: 'live' },
  { title: 'Two-factor sign-in', status: 'live' },
  { title: `More brokers: ${UPCOMING_BROKERS.join(', ')}`, status: 'soon' },
  { title: 'Static IP hosting in India', status: 'soon' },
  { title: 'Global markets', status: 'planned' },
];

export interface RoadmapColumn {
  title: string;
  status: Status;
  items: { title: string; status: Status }[];
}

/** Modules and extras grouped by how far off they are: now (live and beta), next, later. */
export function roadmap(): RoadmapColumn[] {
  const all = [...MODULES.map((m) => ({ title: m.title, status: m.status })), ...ROADMAP_EXTRAS];
  const pick = (...statuses: Status[]) => all.filter((item) => statuses.includes(item.status));
  return [
    { title: 'Available now', status: 'live', items: pick('live', 'beta') },
    { title: 'Next', status: 'soon', items: pick('soon') },
    { title: 'Later', status: 'planned', items: pick('planned') },
  ];
}

/** "a, b and c" */
export function listSentence(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The banner and FAQ wording, from the statuses above. */
export function availabilitySummary() {
  const shorts = (status: Status) => MODULES.filter((m) => m.status === status).map((m) => m.short);
  const live = shorts('live');
  const beta = shorts('beta');
  const soon = shorts('soon');
  const planned = shorts('planned');
  return {
    live,
    beta,
    soon,
    planned,
    banner: `${capitalise(listSentence(live))}${beta.length ? `, with ${listSentence(beta)} in beta` : ''}.`,
    faq: [
      live.length && `Available now: ${listSentence(live)}.`,
      beta.length && `In beta: ${listSentence(beta)}.`,
      soon.length && `Coming next: ${listSentence(soon)}.`,
      planned.length && `Planned after that: ${listSentence(planned)}.`,
    ]
      .filter(Boolean)
      .join(' '),
  };
}
