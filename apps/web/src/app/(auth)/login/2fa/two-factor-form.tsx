'use client';

import { normalizeBackupCode } from '@algotrade/domain/auth';
import { ProblemCode } from '@algotrade/domain/problem';
import { Alert } from '@algotrade/ui/alert';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { type FormEvent, useState } from 'react';

import { FLOW_EXPIRED } from '@/features/auth/flow-expired';
import { OtpInput } from '@/features/auth/otp-input';
import {
  authInputClass,
  authLabelClass,
  Checkbox,
  ComingSoonOption,
  PrimaryLink,
  SubmitButton,
} from '@/features/auth/ui';

import { verifyTwoFactorAction } from '../../actions';

type Method = 'TOTP' | 'BACKUP_CODE';

export function TwoFactorForm({ trustDevice: initialTrust }: { trustDevice: boolean }) {
  const [method, setMethod] = useState<Method>('TOTP');
  const [code, setCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(initialTrust);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    if (busy) return;
    const ready =
      method === 'TOTP' ? /^\d{6}$/.test(value) : normalizeBackupCode(value).length === 10;
    if (!ready) {
      setError(
        method === 'TOTP'
          ? 'Enter the 6-digit code from your authenticator app'
          : 'Enter a backup code, like ABCDE-FGHJK',
      );
      return;
    }
    setBusy(true);
    setError(null);
    const result = await verifyTwoFactorAction({ method, code: value, trustDevice });
    // On success the action redirects and this page goes away; keep the busy state until then.
    if (result && !result.ok) {
      setBusy(false);
      // The challenge is gone at auth-service: only signing in again helps.
      setExpired(
        result.code === FLOW_EXPIRED ||
          result.code === ProblemCode.ChallengeExpired ||
          result.code === ProblemCode.TooManyRequests,
      );
      setError(result.fieldErrors?.code ?? result.error);
      setCode(''); // a wrong code clears the boxes
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(code);
  }

  function switchMethod(next: Method) {
    setMethod(next);
    setCode('');
    setError(null);
  }

  if (expired) {
    return (
      <div className="grid gap-5">
        <Alert tone="error">{error}</Alert>
        <PrimaryLink href="/login">Sign in again</PrimaryLink>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      {method === 'TOTP' ? (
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
          autoFocus
        />
      ) : (
        <FormField
          label="Backup code"
          error={error ?? undefined}
          hint="One of the 10 codes you saved. Each works once."
          labelClassName={authLabelClass}
        >
          <Input
            value={code}
            onChange={(event) => {
              setCode(event.target.value.slice(0, 20));
              if (error) setError(null);
            }}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABCDE-FGHJK"
            autoFocus
            disabled={busy}
            className={`${authInputClass} font-mono tracking-wider uppercase`}
          />
        </FormField>
      )}
      <Checkbox
        label="Don't ask again on this browser for 30 days"
        checked={trustDevice}
        onChange={(event) => setTrustDevice(event.target.checked)}
        disabled={busy}
      />
      <SubmitButton busy={busy} busyLabel="Checking…">
        Verify and continue
      </SubmitButton>
      <div className="grid gap-3">
        <button
          type="button"
          onClick={() => switchMethod(method === 'TOTP' ? 'BACKUP_CODE' : 'TOTP')}
          className="h-11 text-sm font-medium text-accent hover:underline"
        >
          {method === 'TOTP' ? 'Use a backup code' : 'Use the authenticator app'}
        </button>
        <ComingSoonOption>Send code by SMS instead</ComingSoonOption>
      </div>
    </form>
  );
}
