'use client';

import {
  registerCompleteSchema,
  registerStartSchema,
  type SignupRole,
} from '@algotrade/domain/auth';
import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { CodeInput } from '@algotrade/ui/code-input';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { PasswordInput } from '@algotrade/ui/password-input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { applyActionResult } from '@/features/auth/form-errors';

import { registerCompleteAction, registerStartAction } from '../actions';

type StartValues = z.input<typeof registerStartSchema>;
type CompleteValues = z.input<typeof registerCompleteSchema>;

/** Step 1: email, a code is sent. Step 2: code and password; the account is created and signed in. */
export function RegisterForm({ roles }: { roles: SignupRole[] }) {
  const [email, setEmail] = useState<string | null>(null);
  const [validMinutes, setValidMinutes] = useState(5);
  const [resendAt, setResendAt] = useState(0);

  return email === null ? (
    <EmailStep
      onSent={(sentTo, resendAfter, minutes) => {
        setEmail(sentTo);
        setValidMinutes(minutes);
        setResendAt(Date.now() + resendAfter * 1000);
      }}
    />
  ) : (
    <VerifyStep
      email={email}
      roles={roles}
      validMinutes={validMinutes}
      resendAt={resendAt}
      onResent={(resendAfter) => setResendAt(Date.now() + resendAfter * 1000)}
      onChangeEmail={() => setEmail(null)}
    />
  );
}

function EmailStep({
  onSent,
}: {
  onSent: (email: string, resendAfterSeconds: number, validMinutes: number) => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<StartValues, unknown, z.output<typeof registerStartSchema>>({
    resolver: zodResolver(registerStartSchema),
    defaultValues: { email: '' },
    mode: 'onSubmit', // no errors while the user is still moving between fields
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await registerStartAction(values);
    if (result.ok)
      onSent(result.data.email, result.data.resendAfterSeconds, result.data.validMinutes);
    else setFormError(applyActionResult(form, result));
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      <FormField label="Email" error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="email"
          autoFocus
          inputMode="email"
          {...form.register('email')}
        />
      </FormField>
      <Button type="submit" size="lg" loading={isSubmitting}>
        Send code
      </Button>
    </form>
  );
}

function VerifyStep({
  email,
  roles,
  validMinutes,
  resendAt,
  onResent,
  onChangeEmail,
}: {
  email: string;
  roles: SignupRole[];
  validMinutes: number;
  resendAt: number;
  onResent: (resendAfterSeconds: number) => void;
  onChangeEmail: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  // Shown only after auth-service confirmed the mail server accepted the email.
  const [notice, setNotice] = useState<string>(
    `We sent a code to ${email}. It is valid for ${minutesText(validMinutes)}.`,
  );
  const [resending, setResending] = useState(false);
  const secondsLeft = useSecondsUntil(resendAt);
  const form = useForm<CompleteValues, unknown, z.output<typeof registerCompleteSchema>>({
    resolver: zodResolver(registerCompleteSchema),
    defaultValues: { email, otp: '', password: '', confirmPassword: '', role: roles[0]?.code },
    mode: 'onSubmit', // no errors while the user is still moving between fields
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;

  const onSubmit = form.handleSubmit(
    async (values) => {
      setFormError(null);
      const result = await registerCompleteAction(values);
      setFormError(applyActionResult(form, result));
    },
    // Invalid input: drop the previous server error so it is not shown next to the new field error.
    () => setFormError(null),
  );

  async function resend() {
    setResending(true);
    setFormError(null);
    const result = await registerStartAction({ email });
    setResending(false);
    if (result.ok) {
      onResent(result.data.resendAfterSeconds);
      setNotice(
        `We sent a new code to ${email}. It is valid for ${minutesText(result.data.validMinutes)}.`,
      );
    } else {
      setFormError(result.error);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {formError ? <Alert tone="error">{formError}</Alert> : <Alert tone="info">{notice}</Alert>}
      <input type="hidden" {...form.register('email')} />
      <FormField label="6-digit code" error={errors.otp?.message}>
        <CodeInput autoFocus {...form.register('otp')} />
      </FormField>
      <FormField
        label="Password"
        error={errors.password?.message}
        hint="At least 8 characters. A few random words make a strong, memorable password."
      >
        <PasswordInput autoComplete="new-password" {...form.register('password')} />
      </FormField>
      <FormField label="Confirm password" error={errors.confirmPassword?.message}>
        <PasswordInput autoComplete="new-password" {...form.register('confirmPassword')} />
      </FormField>
      {roles.length > 1 ? (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-xs font-medium text-fg-muted">I am signing up as</legend>
          {roles.map((role) => (
            <label
              key={role.code}
              className="flex items-start gap-3 rounded-md border border-border px-3 py-2 text-sm hover:border-border-strong has-[:checked]:border-accent"
            >
              <input
                type="radio"
                value={role.code}
                className="mt-0.5 size-4 accent-[var(--color-accent)]"
                {...form.register('role')}
              />
              <span className="grid gap-0.5">
                <span className="font-medium">{role.name}</span>
                {role.description ? (
                  <span className="text-fg-muted">{role.description}</span>
                ) : null}
              </span>
            </label>
          ))}
          {errors.role?.message ? (
            <p role="alert" className="text-xs text-down">
              {errors.role.message}
            </p>
          ) : null}
        </fieldset>
      ) : (
        <input type="hidden" {...form.register('role')} />
      )}
      <Button type="submit" size="lg" loading={isSubmitting || (isSubmitSuccessful && !formError)}>
        Create account
      </Button>
      <div className="flex items-center justify-between text-xs">
        <Button variant="link" size="sm" onClick={onChangeEmail}>
          Use another email
        </Button>
        <Button
          variant="link"
          size="sm"
          disabled={secondsLeft > 0 || resending}
          onClick={() => void resend()}
        >
          {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}
        </Button>
      </div>
    </form>
  );
}

function minutesText(minutes: number): string {
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}

function useSecondsUntil(deadline: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline <= Date.now()) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= deadline) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
