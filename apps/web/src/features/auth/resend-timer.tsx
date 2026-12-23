'use client';

import { toast } from '@algotrade/ui/toaster';
import { useState } from 'react';

import type { ActionResult } from '@/lib/action-result';

import { useNowSeconds } from './hooks';

/**
 * "Didn't get it? Resend in 0:42", then a "Resend code" button. The wait comes from the server
 * (it sets when a new code may be sent); resending shows a "New code sent" toast.
 */
export function ResendTimer({
  resendAt: initialResendAt,
  onResend,
  onError,
  prompt = "Didn't get it?",
}: {
  /** Epoch ms. */
  resendAt: number;
  onResend: () => Promise<ActionResult<{ resendAt: number }>>;
  onError: (result: Extract<ActionResult<unknown>, { ok: false }>) => void;
  prompt?: string;
}) {
  const [resendAt, setResendAt] = useState(initialResendAt);
  const [sending, setSending] = useState(false);
  const now = useNowSeconds();
  const left = now === null ? null : Math.max(0, Math.ceil(resendAt / 1000 - now));

  async function resend() {
    setSending(true);
    try {
      const result = await onResend();
      if (result.ok) {
        setResendAt(result.data.resendAt);
        toast.success('New code sent');
      } else {
        if (result.retryAfterSeconds) setResendAt(Date.now() + result.retryAfterSeconds * 1000);
        onError(result);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <p className="text-sm text-fg-muted">
      {prompt}{' '}
      {left === null || left > 0 ? (
        <span>
          Resend in{' '}
          <span className="font-mono tabular-nums">{left === null ? '' : formatClock(left)}</span>
        </span>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={sending}
          className="font-medium text-accent underline-offset-4 hover:underline disabled:opacity-60"
        >
          {sending ? 'Sending…' : 'Resend code'}
        </button>
      )}
    </p>
  );
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
