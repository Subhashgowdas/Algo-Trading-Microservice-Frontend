'use client';

import type { BrokerAccountView } from '@algotrade/api-client';
import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { Dialog, DialogClose, DialogContent } from '@algotrade/ui/dialog';
import { toast } from '@algotrade/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Plug } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import {
  connectionPrompt,
  currentState,
  earlyKiteLogin,
  istDate,
  type PromptKind,
} from '@/lib/broker-session';
import { errorMessage } from '@/lib/bff';
import { formatDateTime } from '@/lib/format';

import { brokerGuide } from './broker-directory';
import { startBrokerLogin } from './connect';

const COPY: Record<PromptKind, { title: string; description: string }> = {
  welcome: {
    title: 'Welcome to AlgoTrade',
    description:
      'Connect your broker to get started. You create an API app at your broker once; after that, connecting takes one login a day.',
  },
  'finish-setup': {
    title: 'Finish connecting your broker',
    description:
      'Your API credentials are saved. Log in at the broker once to start today’s session.',
  },
  reconnect: {
    title: 'Good to see you again',
    description:
      'Broker sessions end every morning, so today needs a fresh login. It takes a few seconds.',
  },
};

/**
 * The once-a-day prompt: a new user is welcomed and sent to set up a broker; a returning user whose
 * session ended is asked to log in again, with the button right here. Shown at most once per Indian
 * calendar day (remembered in this browser) and never while a session is live.
 */
export function ConnectionPrompt({
  userId,
  accounts,
  now,
}: {
  userId: number;
  accounts: BrokerAccountView[];
  now: number;
}) {
  const kind = connectionPrompt(accounts, now);
  const storageKey = `algotrade:connect-prompt:${userId}`;
  // Decided once, when the accounts first arrive (this component only renders after they load).
  const [open, setOpen] = useState(() => kind !== null && !shownToday(storageKey, now));

  // Remember that it was shown, so it stays away for the rest of the day.
  useEffect(() => {
    if (open) markShownToday(storageKey, now);
  }, [open, storageKey, now]);

  // A session became live (e.g. logged in from the popup): nothing left to ask.
  const visible = open && kind !== null;
  const copy = kind ? COPY[kind] : null;
  const target =
    kind === 'reconnect' || kind === 'finish-setup'
      ? (accounts.find((a) => currentState(a, now) === 'EXPIRED') ?? accounts[0])
      : undefined;

  return (
    <Dialog open={visible} onOpenChange={setOpen}>
      {copy ? (
        <DialogContent title={copy.title} description={copy.description}>
          {target ? (
            <ReconnectBody account={target} now={now} onDone={() => setOpen(false)} />
          ) : (
            <WelcomeBody />
          )}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function WelcomeBody() {
  return (
    <div className="grid gap-4">
      <ol className="grid list-decimal gap-1.5 pl-5 text-sm text-fg-muted">
        <li>Create an API app in your broker’s developer console (we show you where).</li>
        <li>Paste its API key and secret into AlgoTrade; they are stored encrypted.</li>
        <li>Log in at the broker once a day; AlgoTrade then trades through that session.</li>
      </ol>
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button variant="ghost">Later</Button>
        </DialogClose>
        <Button asChild>
          <Link href="/app/settings/brokers">
            Connect a broker <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}

function ReconnectBody({
  account,
  now,
  onDone,
}: {
  account: BrokerAccountView;
  now: number;
  onDone: () => void;
}) {
  const code = account.brokerCode ?? '';
  const name = brokerGuide(code, account.displayName).name;
  const connect = useMutation({
    mutationFn: () => startBrokerLogin(code),
    onSuccess: onDone,
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <div className="grid gap-4">
      {account.sessionExpiresAt && currentState(account, now) === 'EXPIRED' ? (
        <p className="text-sm text-fg-muted">
          Your last {name} session ended {formatDateTime(account.sessionExpiresAt)}.
        </p>
      ) : null}
      {earlyKiteLogin(code, now) ? (
        <Alert tone="warn">
          Zerodha clears sessions made before about 7:00 AM. If you log in now, you may need to log
          in again after 7:00.
        </Alert>
      ) : null}
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button variant="ghost">Later</Button>
        </DialogClose>
        <Button loading={connect.isPending} onClick={() => connect.mutate()}>
          <Plug aria-hidden /> Log in to {name}
        </Button>
      </div>
    </div>
  );
}

function shownToday(key: string, now: number): boolean {
  try {
    return localStorage.getItem(key) === istDate(now);
  } catch {
    return false; // storage blocked: show it on this page load only
  }
}

function markShownToday(key: string, now: number): void {
  try {
    localStorage.setItem(key, istDate(now));
  } catch {
    // storage blocked
  }
}
