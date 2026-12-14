'use client';

import type { BrokerAccountView } from '@algotrade/api-client';
import { cn } from '@algotrade/ui/cn';
import { toast } from '@algotrade/ui/toaster';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { currentState, dueWarning, isLive, istDate, overallState } from '@/lib/broker-session';
import { formatTime } from '@/lib/format';
import { marketStatus } from '@/lib/market-hours';

import { brokerGuide } from './broker-directory';
import { onBrokerMessage } from './connect';
import { ConnectionPrompt } from './connection-prompt';
import { brokerKeys } from './query-keys';
import { STATE_DISPLAY, TONE_DOT, TONE_TEXT } from './session-display';
import { useBrokerAccounts, useNow } from './use-broker-accounts';

interface SessionEvent {
  type: 'SESSION_LIVE' | 'SESSION_EXPIRING' | 'SESSION_EXPIRED' | 'SESSION_ENDED';
  brokerCode: string;
  expiresAt?: string;
  minutesLeft?: number;
}

/**
 * Lives in the app header on every page: the broker status pill, the reminders, and the daily
 * connection prompt.
 * - Live updates come from /api/events (server-sent events from broker-service); the same
 *   warnings are also computed here from the session's end time, so they still appear if the event
 *   stream is down. Each warning is shown once, whichever source is first.
 * - Expiry warnings (10 and 5 minutes before) only while the market is open; the market-open
 *   reminder once a day if no session is live.
 */
export function BrokerSessionWatch({ userId }: { userId: number }) {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();
  const now = useNow(15_000);
  const { data: accounts = [], isSuccess } = useBrokerAccounts();
  const shown = useRef(new Set<string>());

  const once = (key: string, show: () => void) => {
    if (shown.current.has(key)) return;
    shown.current.add(key);
    show();
  };

  // Live events from broker-service, and broker logins finished in a popup or another tab.
  useEffect(() => {
    const refresh = () => void queryClient.invalidateQueries({ queryKey: brokerKeys.accounts() });
    const source = typeof EventSource === 'undefined' ? null : new EventSource('/api/events');
    if (source) {
      source.onmessage = (message: MessageEvent<string>) => {
        let event: SessionEvent;
        try {
          event = JSON.parse(message.data) as SessionEvent;
        } catch {
          return;
        }
        refresh();
        const name = brokerGuide(event.brokerCode).name;
        if (event.type === 'SESSION_EXPIRING' && event.minutesLeft !== undefined) {
          const lead = event.minutesLeft <= 5 ? 5 : 10;
          once(`warn:${event.brokerCode}:${event.expiresAt}:${lead}`, () =>
            toast.warning(`${name} session ends in ${event.minutesLeft} min`, {
              description: 'Trading through AlgoTrade stops then. Log in again to keep trading.',
            }),
          );
        } else if (event.type === 'SESSION_EXPIRED') {
          once(`expired:${event.brokerCode}:${event.expiresAt}`, () =>
            toast.error(`${name} session has ended`, {
              description: 'Log in to the broker again to trade.',
            }),
          );
        }
      };
    }
    const stopBroker = onBrokerMessage(refresh);
    return () => {
      source?.close();
      stopBroker();
    };
  }, [queryClient]);

  // Expiry warnings from the clock (fallback for the event stream) and the market-open reminder.
  const marketOpen = marketStatus(new Date(now)).phase !== 'closed';
  useEffect(() => {
    if (!isSuccess || !marketOpen) return;
    for (const account of accounts) {
      const lead = dueWarning(account, now);
      if (lead === null) continue;
      const name = brokerGuide(account.brokerCode ?? '', account.displayName).name;
      once(`warn:${account.brokerCode}:${account.sessionExpiresAt}:${lead}`, () =>
        toast.warning(`${name} session ends at ${formatTime(account.sessionExpiresAt)}`, {
          description: `About ${lead} minutes left. Log in again to keep trading.`,
        }),
      );
    }
    const anyLive = accounts.some((a) => isLive(currentState(a, now)));
    if (accounts.length > 0 && !anyLive) {
      remindOncePerDay(`algotrade:market-reminder:${userId}`, now, () =>
        toast.info('The market is open', {
          description: 'No broker session is live yet. Connect your broker to trade today.',
          action: {
            label: 'Connect',
            onClick: () => router.push('/app/settings/brokers'),
          },
        }),
      );
    }
  }, [accounts, isSuccess, marketOpen, now, router, userId]);

  const overall = isSuccess ? overallState(accounts, now) : null;
  const onBrokersPage = pathname.startsWith('/app/settings/brokers');

  return (
    <>
      {overall ? <StatusPill state={overall} accounts={accounts} now={now} /> : null}
      {isSuccess && !onBrokersPage ? (
        <ConnectionPrompt userId={userId} accounts={accounts} now={now} />
      ) : null}
    </>
  );
}

function StatusPill({
  state,
  accounts,
  now,
}: {
  state: ReturnType<typeof overallState>;
  accounts: BrokerAccountView[];
  now: number;
}) {
  const display =
    state === 'NONE' ? { label: 'No broker', tone: 'neutral' as const } : STATE_DISPLAY[state];
  const live = accounts.find((a) => isLive(currentState(a, now)));
  const title =
    state === 'NONE'
      ? 'No broker added yet'
      : live
        ? `${brokerGuide(live.brokerCode ?? '', live.displayName).name} session until ${formatTime(live.sessionExpiresAt)}`
        : 'Broker session not live';
  return (
    <Link
      href="/app/settings/brokers"
      title={title}
      className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium hover:border-border-strong"
    >
      <span
        className={cn(
          'size-2 rounded-full',
          TONE_DOT[display.tone],
          state === 'EXPIRING_SOON' && 'animate-pulse',
        )}
        aria-hidden
      />
      <span className="text-fg-muted max-sm:hidden">Broker</span>
      <span className={TONE_TEXT[display.tone]}>{display.label}</span>
    </Link>
  );
}

/** Runs `show` at most once per Indian calendar day per key (kept in localStorage). */
function remindOncePerDay(key: string, now: number, show: () => void) {
  const today = istDate(now);
  try {
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
  } catch {
    // storage blocked: show it, at worst once per page load
  }
  show();
}
