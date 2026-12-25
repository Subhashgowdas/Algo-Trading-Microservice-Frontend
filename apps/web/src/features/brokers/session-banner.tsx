'use client';

import { Button } from '@algotrade/ui/button';
import { toast } from '@algotrade/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { Clock } from 'lucide-react';

import { currentState, minutesLeft } from '@/lib/broker-session';
import { errorMessage } from '@/lib/bff';
import { formatTime } from '@/lib/format';
import { marketStatus } from '@/lib/market-hours';

import { brokerGuide } from './broker-directory';
import { startBrokerLogin } from './connect';
import { useBrokerAccounts, useNow } from './use-broker-accounts';

/**
 * A countdown under the header while a session is about to end (the last 10 minutes) during market
 * hours. Outside market hours an ending session is not urgent, so nothing is shown.
 */
export function SessionBanner() {
  const now = useNow(5_000);
  const { data: accounts = [] } = useBrokerAccounts();
  const ending = accounts.find((a) => currentState(a, now) === 'EXPIRING_SOON');
  const code = ending?.brokerCode ?? '';
  const connect = useMutation({
    mutationFn: () => startBrokerLogin(code),
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (!ending || marketStatus(new Date(now)).phase === 'closed') return null;
  const name = brokerGuide(code, ending.displayName).name;
  const left = minutesLeft(ending, now) ?? 0;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 border-b border-warn/30 bg-warn/10 px-5 py-2 text-sm"
    >
      <Clock className="size-4 text-warn" aria-hidden />
      <span>
        Your {name} session ends in <strong className="num">{left} min</strong> (
        {formatTime(ending.sessionExpiresAt)}). Trading through AlgoTrade stops then.
      </span>
      <Button
        size="sm"
        variant="secondary"
        className="ml-auto"
        loading={connect.isPending}
        onClick={() => connect.mutate()}
      >
        Log in again
      </Button>
    </div>
  );
}
