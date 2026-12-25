import type { BrokerAccountView } from '@algotrade/api-client';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Skeleton } from '@algotrade/ui/skeleton';
import {
  ArrowRight,
  CandlestickChart,
  CheckCircle2,
  Circle,
  Clock,
  Landmark,
  type LucideIcon,
  Workflow,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';

import { brokerGuide } from '@/features/brokers/broker-directory';
import {
  STATE_DISPLAY,
  stateDetail,
  TONE_DOT,
  TONE_TEXT,
} from '@/features/brokers/session-display';
import { MarketTile } from '@/features/shell/market-tile';
import { formatTime } from '@/lib/format';
import { currentState, isLive } from '@/lib/broker-session';
import { greeting } from '@/lib/market-hours';
import { getBrokerAccounts } from '@/server/data/brokers';
import { loadSignedIn } from '@/server/data/signed-in';
import { requireSession } from '@/server/session/current';

export const metadata: Metadata = { title: 'Overview' };

const today = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export default function OverviewPage() {
  const now = new Date();
  return (
    <div className="mx-auto grid max-w-6xl gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <p className="text-sm text-fg-subtle">{today.format(now)}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{greeting(now)}</h1>
        </div>
        <Button asChild variant="secondary">
          <Link href="/app/settings/brokers">
            <Landmark aria-hidden /> Manage brokers
          </Link>
        </Button>
      </div>
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewContent />
      </Suspense>
    </div>
  );
}

async function OverviewContent() {
  await requireSession('/app');
  const accounts = await loadSignedIn(getBrokerAccounts, '/app');
  const now = new Date().getTime();
  const live = accounts.find((a) => isLive(currentState(a, now)));
  const connectedBefore = accounts.some((a) => currentState(a, now) !== 'NOT_CONNECTED');

  const steps = [
    { done: true, label: 'Create your account', href: undefined },
    {
      done: accounts.length > 0,
      label: 'Add your broker API app',
      href: '/app/settings/brokers' as const,
    },
    {
      done: live !== undefined,
      label: "Connect today's broker session",
      href: '/app/settings/brokers' as const,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={CandlestickChart} label="Market">
          <MarketTile />
        </Tile>
        <Tile icon={Landmark} label="Broker">
          <p
            className={cn(
              'text-xl font-semibold',
              live ? 'text-up' : accounts.length ? 'text-warn' : '',
            )}
          >
            {live
              ? 'Live'
              : accounts.length
                ? connectedBefore
                  ? 'Expired'
                  : 'Not connected'
                : 'Not set up'}
          </p>
          <p className="text-xs text-fg-subtle">
            {live
              ? brokerGuide(live.brokerCode ?? '').name
              : accounts.length
                ? 'Log in for today'
                : 'Add one to start'}
          </p>
        </Tile>
        <Tile icon={Clock} label="Broker session">
          <p className="num text-xl font-semibold">
            {live ? formatTime(live.sessionExpiresAt).replace(' IST', '') : '—'}
          </p>
          <p className="text-xs text-fg-subtle">
            {live ? 'Ends (IST), then log in again' : 'No session today'}
          </p>
        </Tile>
        <Tile icon={Workflow} label="Strategies">
          <p className="num text-xl font-semibold">0</p>
          <p className="text-xs text-fg-subtle">Strategy builder coming soon</p>
        </Tile>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <CardTitle>Get ready to trade</CardTitle>
              <span className="num text-xs text-fg-subtle">
                {doneCount} of {steps.length}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent to-up transition-[width]"
                style={{ width: `${(doneCount / steps.length) * 100}%` }}
              />
            </div>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-1">
              {steps.map((step) => (
                <li key={step.label}>
                  <StepRow
                    done={step.done}
                    label={step.label}
                    href={step.done ? undefined : step.href}
                  />
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Broker connection</CardTitle>
            <CardDescription>
              Broker sessions end every morning; connect once each trading day.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {accounts.length === 0 ? (
              <div className="grid justify-items-start gap-3 rounded-lg border border-dashed border-border p-4">
                <p className="text-sm text-fg-muted">No broker yet. Zerodha is supported today.</p>
                <Button asChild size="sm">
                  <Link href="/app/settings/brokers">
                    Connect a broker <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
            ) : (
              accounts.map((account) => (
                <BrokerRow key={account.brokerCode} account={account} now={now} />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <HowItWorks />
    </div>
  );
}

const HOW_IT_WORKS = [
  {
    title: 'Your broker, your account',
    body: 'Orders go through your own broker account using an API app you create there. AlgoTrade never holds your money.',
  },
  {
    title: 'One login a day',
    body: 'Brokers end API sessions every morning (Zerodha at 06:00). Log in once each trading day; we remind you when the market opens.',
  },
  {
    title: 'Warned before it ends',
    body: 'If a session is about to end during market hours, you get a warning 10 and 5 minutes before, with a button to log in again.',
  },
  {
    title: 'Secrets stay secret',
    body: 'API keys and session tokens are stored encrypted and never shown again in full, not even to you.',
  },
];

function HowItWorks() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>How AlgoTrade works</CardTitle>
        <CardDescription>What happens behind your broker connection.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {HOW_IT_WORKS.map((step, i) => (
            <li key={step.title} className="grid content-start gap-1.5">
              <span className="num grid size-7 place-items-center rounded-full border border-accent/40 bg-accent/10 text-xs font-semibold text-accent">
                {i + 1}
              </span>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="text-xs text-fg-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function Tile({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2 rounded-xl border border-border bg-surface p-4">
      <p className="flex items-center gap-2 text-xs font-medium text-fg-muted">
        <Icon className="size-4 text-accent" aria-hidden /> {label}
      </p>
      <div className="grid gap-0.5">{children}</div>
    </div>
  );
}

function StepRow({
  done,
  label,
  href,
}: {
  done: boolean;
  label: string;
  href?: '/app/settings/brokers' | undefined;
}) {
  const body = (
    <>
      {done ? (
        <CheckCircle2 className="size-5 text-up" aria-label="Done" />
      ) : (
        <Circle className="size-5 text-fg-subtle" aria-label="To do" />
      )}
      <span className={cn('text-sm', done && 'text-fg-muted line-through')}>{label}</span>
      {href ? <ArrowRight className="ml-auto size-4 text-fg-subtle" aria-hidden /> : null}
    </>
  );
  return href ? (
    <Link href={href} className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-surface-2">
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-3 px-2 py-2.5">{body}</div>
  );
}

function BrokerRow({ account, now }: { account: BrokerAccountView; now: number }) {
  const state = currentState(account, now);
  const display = STATE_DISPLAY[state];
  const name = brokerGuide(account.brokerCode ?? '', account.displayName).name;
  return (
    <Link
      href="/app/settings/brokers"
      className="flex items-center gap-3 rounded-lg border border-border px-3 py-3 hover:border-border-strong"
    >
      <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-sm font-semibold">
        {name.charAt(0)}
      </span>
      <span className="grid flex-1">
        <span className="text-sm font-medium">{name}</span>
        <span className="text-xs text-fg-subtle">{stateDetail(account, state, now)}</span>
      </span>
      <span
        className={cn('flex items-center gap-1.5 text-xs font-medium', TONE_TEXT[display.tone])}
      >
        <span className={cn('size-1.5 rounded-full', TONE_DOT[display.tone])} />
        {display.label}
      </span>
    </Link>
  );
}

function OverviewSkeleton() {
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}
