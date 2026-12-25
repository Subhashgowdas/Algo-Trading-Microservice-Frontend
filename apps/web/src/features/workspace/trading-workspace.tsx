'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { cn } from '@algotrade/ui/cn';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { useBrokerAccounts, useNow } from '@/features/brokers/use-broker-accounts';
import {
  AccountPanel,
  BrokerFundsPanel,
  BrokerLoginPrompt,
  DisciplinePanel,
  KEYS,
  KillSwitchPanel,
  PlanTicket,
  Plans,
  PricesPanel,
  Segmented,
  rulesNotSet,
  useStatus,
} from '@/features/paper-trading/paper-trading';
import {
  type BrokerReadiness,
  PAPER,
  type Side,
  type Ticket,
  brokerChoices,
  brokerName,
  brokerReadiness,
  formatInr,
} from '@/features/paper-trading/model';
import { OrderBook } from '@/features/order-book/order-book';
import { Positions } from '@/features/positions/positions';
import { Baskets } from '@/features/baskets/baskets';
import { AppRail } from '@/features/shell/app-rail';
import { bff } from '@/lib/bff';
import { formatTime } from '@/lib/format';

import { GttList } from './gtt-list';
import { IndexStrip } from './index-strip';
import { SECTIONS, type Section, splitName } from './model';
import { TradeRules } from './trade-rules';
import { Watchlist } from './watchlist';

interface TicketOpen {
  instrument: string;
  side: Side;
  /** New for every opening, so the ticket starts fresh. */
  key: number;
  /** The rest of the ticket, filled in (Repeat on the order book). */
  initial?: Partial<Ticket>;
}

/**
 * The trading page, laid out like a broker terminal: indices along the top, the watchlist on the
 * left, and on the right the dashboard, the order book, positions and holdings, the plans, the baskets, the GTTs and the trade rules. Buy or Sell on a
 * watchlist row opens the plan ticket beside it for that instrument; every plan still passes the
 * discipline checks before it is placed. The frame is tinted: amber on paper, red with real money.
 *
 * Paper is chosen on every visit: real money is picked on purpose, never left over from last time.
 */
export function TradingWorkspace({ canTrade, account }: { canTrade: boolean; account: ReactNode }) {
  const queryClient = useQueryClient();
  const [broker, setBroker] = useState(PAPER);
  const [section, setSection] = useState<Section>('dashboard');
  const [selected, setSelected] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketOpen | null>(null);
  const brokers = useQuery({
    queryKey: KEYS.brokers,
    queryFn: ({ signal }) => bff<string[]>('trading/brokers', { signal }),
    staleTime: 5 * 60_000,
  });
  const choices = brokerChoices(brokers.data);
  const accounts = useBrokerAccounts();
  const now = useNow();
  const readiness = brokerReadiness(broker, accounts.data, now);
  const live = broker !== PAPER;

  // Logged in (from the popup or another tab): ask again for the funds and the checks.
  useEffect(() => {
    if (readiness === 'live') void queryClient.invalidateQueries({ queryKey: KEYS.all });
  }, [readiness, queryClient]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTicket(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openTicket = (instrument: string, side: Side) => {
    setSelected(instrument);
    setTicket({ instrument, side, key: Date.now() });
  };

  return (
    <div className={cn('flex h-dvh border-t-2', live ? 'border-t-down' : 'border-t-warn')}>
      <AppRail className="max-md:hidden" />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center border-b border-border bg-surface/60">
          <IndexStrip className="h-full w-[22rem] shrink-0 border-r border-border max-2xl:hidden" />
          <nav
            aria-label="Workspace"
            className="flex h-full min-w-0 flex-1 [scrollbar-width:none] items-stretch overflow-x-auto pl-2"
          >
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-current={section === s.id ? 'page' : undefined}
                onClick={() => setSection(s.id)}
                className={cn(
                  'shrink-0 px-3 text-sm whitespace-nowrap',
                  section === s.id
                    ? 'font-medium text-accent shadow-[inset_0_-2px_0_var(--accent)]'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                {s.label}
              </button>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-3 px-4 whitespace-nowrap">
            <TopStatus broker={broker} readiness={readiness} onRules={() => setSection('rules')} />
            {choices.length > 1 ? (
              <Segmented
                label="Broker"
                value={broker}
                options={choices.map((code) => ({
                  value: code,
                  label: brokerName(code),
                  className: code === PAPER ? undefined : 'bg-down text-white',
                }))}
                onChange={(next) => {
                  setBroker(next);
                  setTicket(null);
                }}
                disabled={false}
              />
            ) : null}
            {live ? <Badge tone="down">Real money</Badge> : <Badge tone="warn">Paper</Badge>}
            {account}
          </div>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-[24rem_minmax(0,1fr)] max-md:grid-cols-1">
          <aside className="flex min-h-0 flex-col border-r border-border bg-surface/30 max-md:h-[45dvh]">
            <Watchlist
              canTrade={canTrade}
              selected={selected}
              onSelect={setSelected}
              onTrade={openTicket}
            />
          </aside>
          <main className="min-h-0 overflow-y-auto px-5 py-5">
            <div className="mx-auto grid max-w-5xl gap-5">
              {canTrade ? null : (
                <Alert tone="info">
                  Your role can look but not trade. Ask an admin for a role with “Place orders”.
                </Alert>
              )}
              {live && readiness !== 'live' ? (
                <BrokerLoginPrompt broker={broker} readiness={readiness} now={now} />
              ) : null}
              {section === 'dashboard' ? (
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="grid content-start gap-5">
                    <DisciplinePanel broker={broker} readiness={readiness} />
                    {live ? <BrokerFundsPanel broker={broker} readiness={readiness} /> : null}
                    {live ? null : <AccountPanel canTrade={canTrade} />}
                  </div>
                  <div className="grid content-start gap-5">
                    <KillSwitchPanel canTrade={canTrade} />
                    {live ? null : <PricesPanel canTrade={canTrade} />}
                  </div>
                </div>
              ) : null}
              {section === 'orders' ? (
                <OrderBook
                  canTrade={canTrade}
                  onRepeat={(initial) => {
                    setSelected(initial.instrument ?? null);
                    setTicket({
                      instrument: initial.instrument ?? '',
                      side: initial.side ?? 'LONG',
                      key: Date.now(),
                      initial,
                    });
                  }}
                />
              ) : null}
              {section === 'positions' ? <Positions canTrade={canTrade} broker={broker} /> : null}
              {section === 'plans' ? (
                <>
                  {canTrade ? (
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        onClick={() =>
                          setTicket({ instrument: selected ?? '', side: 'LONG', key: Date.now() })
                        }
                      >
                        <Plus aria-hidden /> New plan
                      </Button>
                    </div>
                  ) : null}
                  <Plans canTrade={canTrade} />
                </>
              ) : null}
              {section === 'baskets' ? (
                <Baskets
                  canTrade={canTrade}
                  broker={broker}
                  ready={readiness !== 'login' && readiness !== 'setup'}
                />
              ) : null}
              {section === 'gtts' ? <GttList canTrade={canTrade} live={live} /> : null}
              {section === 'rules' ? <TradeRules broker={broker} /> : null}
            </div>
          </main>
        </div>
      </div>
      {ticket ? (
        <aside
          aria-label="Plan ticket"
          className="fixed inset-y-0 right-0 z-40 flex w-[min(40rem,100vw)] flex-col border-l border-border bg-bg shadow-2xl"
        >
          <div
            className={cn(
              'flex h-12 shrink-0 items-center justify-between border-b border-border px-4 text-sm font-medium',
              ticket.side === 'LONG' ? 'bg-up/10' : 'bg-down/10',
            )}
          >
            <span>
              {ticket.side === 'LONG' ? 'Buy' : 'Sell'}{' '}
              {ticket.instrument ? splitName(ticket.instrument).symbol : 'a new plan'}
              {live ? ` · ${brokerName(broker)}` : ' · Paper'}
            </span>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Close the ticket"
              onClick={() => setTicket(null)}
            >
              <X aria-hidden />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <PlanTicket
              key={`${ticket.key}-${broker}`}
              canTrade={canTrade}
              broker={broker}
              ready={readiness !== 'login' && readiness !== 'setup'}
              initial={{ ...ticket.initial, instrument: ticket.instrument, side: ticket.side }}
              onPlaced={() => {
                setTicket(null);
                setSection('plans');
              }}
            />
          </div>
        </aside>
      ) : null}
    </div>
  );
}

/**
 * The day's discipline in one line, always in view: loss used of the limit, entries left, and a
 * cooling-off or stop. Before the rules are set it says only that, with a link to them.
 */
function TopStatus({
  broker,
  readiness,
  onRules,
}: {
  broker: string;
  readiness: BrokerReadiness;
  onRules: () => void;
}) {
  const ready = readiness === 'paper' || readiness === 'live';
  const status = useStatus(broker, ready);
  if (!ready) return null;
  if (rulesNotSet(status.error)) {
    return (
      <button
        type="button"
        onClick={onRules}
        title="Your trading rules are not set yet: open Trade rules"
        className="rounded-sm bg-warn/15 px-1.5 py-0.5 text-[11px] leading-none font-medium tracking-wide whitespace-nowrap text-warn uppercase hover:bg-warn/25"
      >
        Rules not set
      </button>
    );
  }
  const d = status.data?.discipline;
  if (!d) return null;
  const used = Math.max(0, d.dailyLossLimit - d.dailyLossRemaining);
  const entriesLeft = Math.max(0, d.maxEntriesPerDay - d.entriesToday);
  const killed = status.data
    ? status.data.killSwitch.on || status.data.killSwitch.platformOn
    : false;
  return (
    <span className="flex items-center gap-3 text-xs tabular-nums max-xl:hidden">
      <span className="text-fg-muted">
        Loss <span className="text-fg">{formatInr(used)}</span> / {formatInr(d.dailyLossLimit)}
      </span>
      <span className={cn(entriesLeft === 0 ? 'text-down' : 'text-fg-muted')}>
        Entries left <span className="text-fg">{entriesLeft}</span>
      </span>
      {killed ? (
        <Badge tone="down">Kill switch on</Badge>
      ) : d.halted.length > 0 ? (
        <Badge tone="down">Entries stopped</Badge>
      ) : d.cooldownUntil ? (
        <Badge tone="warn">Cooling off · {formatTime(d.cooldownUntil)}</Badge>
      ) : null}
    </span>
  );
}
