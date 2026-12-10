'use client';

import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { Spinner } from '@algotrade/ui/spinner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { POPUP_FLAG, postBrokerMessage } from '@/features/brokers/connect';
import { bff, errorMessage } from '@/lib/bff';

type Phase = { kind: 'working' } | { kind: 'done' } | { kind: 'failed'; message: string };

/**
 * The state is single-use, so the exchange must run exactly once per page load, also under
 * React's development double-mount. Keyed by state so a new login gets a new exchange.
 */
const exchanges = new Map<string, Promise<void>>();

function exchange(broker: string, requestToken: string, state: string): Promise<void> {
  let pending = exchanges.get(state);
  if (!pending) {
    pending = bff<unknown>(`broker-accounts/${encodeURIComponent(broker)}/session`, {
      method: 'POST',
      body: { requestToken, state },
    }).then(() => undefined);
    exchanges.set(state, pending);
  }
  return pending;
}

export function BrokerCallback({
  broker,
  requestToken,
  state,
  status,
}: {
  broker: string;
  requestToken: string | undefined;
  state: string | undefined;
  status: string | undefined;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(() =>
    status && status !== 'success'
      ? { kind: 'failed', message: 'The broker login was cancelled or did not complete.' }
      : !requestToken || !state
        ? {
            kind: 'failed',
            message: 'The broker did not return a login token. Start the connection again.',
          }
        : { kind: 'working' },
  );

  useEffect(() => {
    const inPopup = readPopupFlag();
    const finish = (next: Phase) => {
      setPhase(next);
      postBrokerMessage(
        next.kind === 'done'
          ? { type: 'connected', broker }
          : { type: 'failed', broker, message: next.kind === 'failed' ? next.message : '' },
      );
      if (inPopup) {
        window.setTimeout(() => window.close(), next.kind === 'done' ? 600 : 2500);
      } else if (next.kind === 'done') {
        router.replace('/app/settings/brokers');
      }
    };

    if (!requestToken || !state || (status && status !== 'success')) {
      if (phase.kind === 'failed') finish(phase);
      return;
    }
    exchange(broker, requestToken, state).then(
      () => finish({ kind: 'done' }),
      (error: unknown) => finish({ kind: 'failed', message: errorMessage(error) }),
    );
    // Runs once per callback; phase is only read for the initial failure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [broker, requestToken, state, status, router]);

  return (
    <div className="grid w-full max-w-sm gap-4 text-center">
      {phase.kind === 'working' ? (
        <div className="grid justify-items-center gap-3">
          <Spinner className="size-6" />
          <p className="text-sm text-fg-muted">Connecting {broker}…</p>
        </div>
      ) : phase.kind === 'done' ? (
        <Alert tone="success">
          <strong className="font-medium">{broker} connected for today.</strong>
          <span className="text-fg-muted">You can close this window.</span>
        </Alert>
      ) : (
        <>
          <Alert tone="error">
            <strong className="font-medium">Could not connect {broker}.</strong>
            <span className="text-fg-muted">{phase.message}</span>
          </Alert>
          <Button asChild variant="secondary">
            <Link href="/app/settings/brokers">Back to brokers</Link>
          </Button>
        </>
      )}
    </div>
  );
}

function readPopupFlag(): boolean {
  try {
    return window.sessionStorage.getItem(POPUP_FLAG) === '1';
  } catch {
    return false;
  }
}
