'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { CopyField } from '@algotrade/ui/copy-field';
import { toast } from '@algotrade/ui/toaster';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

import {
  confirmTwoFactorEnrollmentAction,
  disableTwoFactorAction,
  forgetTrustedBrowsersAction,
  regenerateBackupCodesAction,
  startTwoFactorEnrollmentAction,
} from '@/app/actions/two-factor';
import { BackupCodes } from '@/features/auth/backup-codes';
import { OtpInput } from '@/features/auth/otp-input';
import { ConfirmDialog } from '@/features/shared/confirm-dialog';
import type { ActionResult } from '@/lib/action-result';

export interface TwoFactorView {
  enabled: boolean;
  required: boolean;
  enabledAt: string | undefined;
  backupCodesLeft: number;
  trustedBrowsers: number;
}

type Step =
  | { kind: 'idle' }
  | { kind: 'regenerate' }
  | { kind: 'disable' }
  | { kind: 'enroll'; qr: string; secret: string; account: string }
  | { kind: 'codes'; codes: string[] };

/** Settings → Security: two-factor status, backup codes and trusted browsers. */
export function TwoFactorCard({ status }: { status: TwoFactorView }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [starting, setStarting] = useState(false);

  async function startEnrollment() {
    setStarting(true);
    const result = await startTwoFactorEnrollmentAction();
    setStarting(false);
    if (result.ok) setStep({ kind: 'enroll', ...result.data });
    else toast.error(result.error);
  }

  function finish(codes?: string[]) {
    setStep(codes ? { kind: 'codes', codes } : { kind: 'idle' });
    router.refresh(); // reload the status shown above
  }

  if (step.kind === 'codes') {
    return (
      <div className="grid gap-4">
        <Alert tone="success">
          Save these backup codes now. Each signs you in once without the app; they are not shown
          again, and any older codes no longer work.
        </Alert>
        <BackupCodes codes={step.codes} />
        <Button className="w-fit" onClick={() => setStep({ kind: 'idle' })}>
          I&apos;ve saved them
        </Button>
      </div>
    );
  }

  if (step.kind === 'enroll') {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-fg-muted">
          Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator,
          1Password…), then enter the code it shows.
        </p>
        <div className="flex flex-wrap items-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data: URI drawn on the server */}
          <img
            src={step.qr}
            alt={`QR code to add AlgoTrade (${step.account}) to an authenticator app`}
            width={160}
            height={160}
            className="rounded-lg border border-border bg-white p-2"
          />
          <div className="grid min-w-0 flex-1 basis-48 gap-1.5 text-sm text-fg-muted">
            <span>Can&apos;t scan? Enter this key:</span>
            <CopyField value={step.secret} label="Setup key" />
          </div>
        </div>
        <CodeForm
          label="Code from the app"
          submitLabel="Turn on"
          onCancel={() => setStep({ kind: 'idle' })}
          onSubmit={confirmTwoFactorEnrollmentAction}
          onDone={(data) => {
            toast.success('Two-factor sign-in is on');
            finish(data.backupCodes);
          }}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <Item label="Authenticator app">
          {status.enabled ? (
            <span className="flex items-center gap-2">
              <Badge tone="up">On</Badge>
              {status.enabledAt ? (
                <span className="text-fg-muted">since {formatDate(status.enabledAt)}</span>
              ) : null}
            </span>
          ) : (
            <Badge tone="warn">Off</Badge>
          )}
        </Item>
        <Item label="Backup codes left">
          <span className={status.enabled && status.backupCodesLeft <= 2 ? 'text-warn' : undefined}>
            {status.enabled ? status.backupCodesLeft : '—'}
          </span>
        </Item>
        <Item label="Trusted browsers">{status.trustedBrowsers}</Item>
      </dl>

      {status.required ? (
        <p className="text-sm text-fg-muted">
          Two-factor sign-in is required for every account. A trusted browser skips the code for 30
          days.
        </p>
      ) : null}

      {step.kind === 'regenerate' ? (
        <CodeForm
          label="Enter a code from your authenticator app to make new backup codes"
          submitLabel="Make new codes"
          onCancel={() => setStep({ kind: 'idle' })}
          onSubmit={regenerateBackupCodesAction}
          onDone={(data) => finish(data.backupCodes)}
        />
      ) : step.kind === 'disable' ? (
        <CodeForm
          label="Enter a code from your authenticator app to turn two-factor off"
          submitLabel="Turn off"
          danger
          onCancel={() => setStep({ kind: 'idle' })}
          onSubmit={disableTwoFactorAction}
          onDone={() => {
            toast.success('Two-factor sign-in is off');
            finish();
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {status.enabled ? (
            <Button variant="secondary" onClick={() => setStep({ kind: 'regenerate' })}>
              Make new backup codes
            </Button>
          ) : (
            <Button loading={starting} onClick={() => void startEnrollment()}>
              Turn on two-factor
            </Button>
          )}
          {status.trustedBrowsers > 0 ? (
            <ConfirmDialog
              trigger={<Button variant="secondary">Forget trusted browsers</Button>}
              title="Forget every trusted browser?"
              description="Each browser, including this one, asks for a code at its next sign-in. No one is signed out."
              confirmLabel="Forget them"
              onConfirm={async () => {
                const result = await forgetTrustedBrowsersAction();
                if (!result.ok) {
                  toast.error(result.error);
                  throw new Error(result.error);
                }
                toast.success('Trusted browsers forgotten');
                router.refresh();
              }}
            />
          ) : null}
          {status.enabled && !status.required ? (
            <Button variant="ghost" onClick={() => setStep({ kind: 'disable' })}>
              Turn off
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 rounded-md border border-border bg-surface-2/50 px-3 py-2.5">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function CodeForm<T>({
  label,
  submitLabel,
  danger,
  onSubmit,
  onDone,
  onCancel,
}: {
  label: string;
  submitLabel: string;
  danger?: boolean;
  onSubmit: (code: string) => Promise<ActionResult<T>>;
  onDone: (data: T) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await onSubmit(value);
    setBusy(false);
    if (result.ok) onDone(result.data);
    else {
      setError(result.error);
      setCode('');
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void submit(code);
      }}
    >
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
      <div className="flex gap-2">
        <Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy}>
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(
    new Date(iso),
  );
}
