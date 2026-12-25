'use client';

import { ProblemCode } from '@algotrade/domain/problem';
import { Alert } from '@algotrade/ui/alert';
import { type FormEvent, type ReactNode, useState } from 'react';

import type { ActionResult } from '@/lib/action-result';

import { FLOW_EXPIRED } from './flow-expired';
import { OtpInput } from './otp-input';
import { ResendTimer } from './resend-timer';
import { PrimaryLink, SubmitButton } from './ui';

type Failure = Extract<ActionResult<unknown>, { ok: false }>;

/**
 * "Enter the code we emailed": six boxes that submit themselves, a resend countdown, and a way to
 * start over when the step has expired. Used by sign-up (verify email) and password reset.
 */
export function CodeStep({
  label,
  submitLabel,
  busyLabel,
  verify,
  resend,
  resendAt,
  restart,
  below,
}: {
  label: string;
  submitLabel: string;
  busyLabel: string;
  /** A Server Action: redirects on success, returns the failure otherwise. */
  verify: (input: { code: string }) => Promise<ActionResult>;
  resend: () => Promise<ActionResult<{ resendAt: number }>>;
  /** Epoch ms. */
  resendAt: number;
  /** Where to start over, and its label ("Start again"). */
  restart: { href: '/signup' | '/forgot-password'; label: string };
  below?: ReactNode;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);

  function showFailure(result: Failure) {
    if (result.code === FLOW_EXPIRED || result.code === ProblemCode.RegistrationExpired) {
      setEnded(true);
      setNotice(result);
    } else if (result.code === ProblemCode.InvalidCode || result.fieldErrors?.code) {
      setError(result.fieldErrors?.code ?? result.error);
    } else {
      setNotice(result);
    }
  }

  async function submit(value: string) {
    if (busy) return;
    if (!/^\d{6}$/.test(value)) {
      setError('Enter the 6-digit code');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const result = await verify({ code: value });
    if (result && !result.ok) {
      setBusy(false);
      setCode(''); // a wrong code clears the boxes
      showFailure(result);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(code);
  }

  if (ended) {
    return (
      <div className="grid gap-5">
        <Alert tone="error">{notice?.error}</Alert>
        <PrimaryLink href={restart.href}>{restart.label}</PrimaryLink>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      {notice ? <Alert tone="error">{notice.error}</Alert> : null}
      <OtpInput
        label={label}
        value={code}
        onChange={(value) => {
          setCode(value);
          if (error) setError(null);
        }}
        onComplete={(value) => void submit(value)}
        error={error ?? undefined}
        disabled={busy}
        autoFocus
      />
      <SubmitButton busy={busy} busyLabel={busyLabel}>
        {submitLabel}
      </SubmitButton>
      <div className="grid gap-2">
        <ResendTimer resendAt={resendAt} onResend={resend} onError={showFailure} />
        {below}
      </div>
    </form>
  );
}
