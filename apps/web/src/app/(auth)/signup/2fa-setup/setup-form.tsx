'use client';

import { ProblemCode } from '@algotrade/domain/problem';
import { Alert } from '@algotrade/ui/alert';
import { CopyField } from '@algotrade/ui/copy-field';
import { type FormEvent, useState } from 'react';

import { FLOW_EXPIRED } from '@/features/auth/flow-expired';
import { OtpInput } from '@/features/auth/otp-input';
import { Checkbox, PrimaryLink, SubmitButton } from '@/features/auth/ui';

import { confirmTwoFactorSetupAction } from '../../actions';

export function SetupForm({
  qr,
  secret,
  account,
  trustDevice: initialTrust,
}: {
  qr: string;
  secret: string;
  account: string;
  trustDevice: boolean;
}) {
  const [code, setCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(initialTrust);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    if (busy) return;
    if (!/^\d{6}$/.test(value)) {
      setError('Enter the 6-digit code from the app');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await confirmTwoFactorSetupAction({ code: value, trustDevice });
    // On success the action redirects to the backup codes; keep the busy state until then.
    if (!result || result.ok) return;
    setBusy(false);
    setCode('');
    if (
      result.code === FLOW_EXPIRED ||
      result.code === ProblemCode.ChallengeExpired ||
      result.code === ProblemCode.TooManyRequests
    ) {
      setEnded(result.error);
    } else {
      setError(result.fieldErrors?.code ?? result.error);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(code);
  }

  if (ended) {
    return (
      <div className="grid gap-5">
        <Alert tone="error">{ended}</Alert>
        <PrimaryLink href="/login">Sign in again</PrimaryLink>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <ol className="grid gap-5 text-sm">
        <li className="grid gap-1">
          <span className="font-medium text-fg">1. Install an authenticator app</span>
          <span className="text-fg-muted">
            Google Authenticator, Microsoft Authenticator, 1Password or any app that supports
            time-based codes.
          </span>
        </li>
        <li className="grid gap-3">
          <span className="font-medium text-fg">2. Scan this QR code with the app</span>
          <div className="flex flex-wrap items-center gap-5">
            {/* A data: URI drawn on the server; next/image adds nothing here. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qr}
              alt={`QR code to add AlgoTrade (${account}) to an authenticator app`}
              width={168}
              height={168}
              className="rounded-xl border border-border-strong bg-white p-2"
            />
            <div className="grid min-w-0 flex-1 basis-48 gap-1.5 text-fg-muted">
              <span>Can&apos;t scan? Enter this key in the app instead:</span>
              <CopyField value={secret} label="Setup key" />
            </div>
          </div>
        </li>
        <li className="grid gap-3">
          <span className="font-medium text-fg">3. Enter the 6-digit code the app shows</span>
          <OtpInput
            label="Authentication code"
            value={code}
            onChange={(value) => {
              setCode(value);
              if (error) setError(null);
            }}
            onComplete={(value) => void submit(value)}
            error={error ?? undefined}
            disabled={busy}
          />
        </li>
      </ol>
      <Checkbox
        label="Don't ask again on this browser for 30 days"
        checked={trustDevice}
        onChange={(event) => setTrustDevice(event.target.checked)}
        disabled={busy}
      />
      <SubmitButton busy={busy} busyLabel="Checking…">
        Turn on two-factor
      </SubmitButton>
    </form>
  );
}
