'use client';

import { loginSchema } from '@algotrade/domain/auth';
import { ProblemCode } from '@algotrade/domain/problem';
import { Alert } from '@algotrade/ui/alert';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { PasswordInput } from '@algotrade/ui/password-input';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { applyActionResult } from '@/features/auth/form-errors';
import {
  authInputClass,
  authLabelClass,
  Checkbox,
  ComingSoonOption,
  OrDivider,
  SubmitButton,
} from '@/features/auth/ui';
import type { ActionResult } from '@/lib/action-result';

import { loginAction } from '../actions';

type Values = z.input<typeof loginSchema>;
type Failure = Extract<ActionResult, { ok: false }>;

export function LoginForm({ next, notice }: { next: string; notice?: string | undefined }) {
  const [failure, setFailure] = useState<Failure | null>(null);
  const form = useForm<Values, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', trustDevice: false },
    mode: 'onSubmit', // validate on submit first, then live while the user corrects a field
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFailure(null);
    const result = await loginAction(values, next);
    const message = applyActionResult(form, result);
    if (message && result && !result.ok) {
      setFailure(result);
      form.resetField('password', { keepError: true });
      form.setFocus('password');
    }
  });

  const busy = isSubmitting || (isSubmitSuccessful && !failure);

  return (
    <div className="grid gap-6">
      <ComingSoonOption>Continue with Google</ComingSoonOption>
      <OrDivider>or with email</OrDivider>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        {notice && !failure ? <Alert tone="info">{notice}</Alert> : null}
        {failure ? <SignInError failure={failure} /> : null}
        <FormField label="Email" error={errors.email?.message} labelClassName={authLabelClass}>
          <Input
            type="email"
            autoComplete="username"
            autoFocus
            inputMode="email"
            placeholder="you@example.com"
            className={authInputClass}
            disabled={busy}
            {...form.register('email')}
          />
        </FormField>
        <FormField
          label="Password"
          error={errors.password?.message}
          labelClassName={authLabelClass}
          labelAside={
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-accent hover:underline"
            >
              Forgot password?
            </Link>
          }
        >
          <PasswordInput
            autoComplete="current-password"
            className={authInputClass}
            disabled={busy}
            {...form.register('password')}
          />
        </FormField>
        <Checkbox label="Trust this browser for 30 days" {...form.register('trustDevice')} />
        <SubmitButton busy={busy} busyLabel="Signing in…">
          Sign in
        </SubmitButton>
      </form>
    </div>
  );
}

/** Never says which of email or password was wrong. */
function SignInError({ failure }: { failure: Failure }) {
  if (failure.code === ProblemCode.AccountLocked) {
    const minutes = Math.max(1, Math.ceil((failure.retryAfterSeconds ?? 900) / 60));
    return (
      <Alert tone="error">
        <strong className="font-semibold">Account locked</strong>
        <span>
          Too many failed sign-ins. Try again in {minutes} minute{minutes === 1 ? '' : 's'}, or{' '}
          <Link href="/forgot-password" className="font-medium text-accent hover:underline">
            reset your password
          </Link>
          .
        </span>
      </Alert>
    );
  }
  const left = failure.attemptsLeft;
  return (
    <Alert tone="error">
      <strong className="font-semibold">{failure.error}</strong>
      {left !== undefined ? (
        <span>
          {left === 0
            ? 'Your account is now locked for 15 minutes.'
            : `${left} attempt${left === 1 ? '' : 's'} left before your account is locked for 15 minutes.`}
        </span>
      ) : null}
      {failure.retryAfterSeconds && failure.code === ProblemCode.TooManyRequests ? (
        <span>Try again in about {Math.ceil(failure.retryAfterSeconds / 60)} minutes.</span>
      ) : null}
    </Alert>
  );
}
