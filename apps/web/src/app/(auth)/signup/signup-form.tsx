'use client';

import { type SignupRole, signupSchema } from '@algotrade/domain/auth';
import { Alert } from '@algotrade/ui/alert';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { PasswordInput } from '@algotrade/ui/password-input';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';

import { applyActionResult } from '@/features/auth/form-errors';
import { PasswordChecklist } from '@/features/auth/password-checklist';
import {
  authInputClass,
  authLabelClass,
  Checkbox,
  ComingSoonOption,
  OrDivider,
  SubmitButton,
} from '@/features/auth/ui';

import { signupAction } from '../actions';

type Values = z.input<typeof signupSchema>;

const legalLink = 'font-medium text-accent hover:underline';

export function SignupForm({ roles }: { roles: SignupRole[] }) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values, unknown, z.output<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: '',
      password: '',
      role: roles[0]?.code,
      // The checkbox starts unticked; the schema only accepts true.
      acceptTerms: false as unknown as true,
      marketing: false,
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;
  const password = useWatch({ control: form.control, name: 'password' }) ?? '';

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await signupAction(values);
    const message = applyActionResult(form, result);
    if (message) setFormError(message);
  });

  const busy = isSubmitting || (isSubmitSuccessful && !formError);

  return (
    <div className="grid gap-6">
      <ComingSoonOption>Sign up with Google</ComingSoonOption>
      <OrDivider>or with email</OrDivider>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        <FormField
          label="Work or personal email"
          error={errors.email?.message}
          labelClassName={authLabelClass}
        >
          <Input
            type="email"
            autoComplete="email"
            autoFocus
            inputMode="email"
            placeholder="you@example.com"
            className={authInputClass}
            disabled={busy}
            {...form.register('email')}
          />
        </FormField>
        <div className="grid gap-3">
          <FormField
            label="Password"
            error={errors.password?.message}
            labelClassName={authLabelClass}
          >
            <PasswordInput
              autoComplete="new-password"
              className={authInputClass}
              disabled={busy}
              {...form.register('password')}
            />
          </FormField>
          <PasswordChecklist value={password} />
        </div>
        {roles.length > 1 ? (
          <fieldset className="grid gap-2" disabled={busy}>
            <legend className="mb-2 text-sm font-medium">I am signing up as</legend>
            {roles.map((role) => (
              <label
                key={role.code}
                className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-border-strong px-3.5 py-3 text-sm hover:border-fg-subtle has-[:checked]:border-accent has-[:checked]:ring-[3px] has-[:checked]:ring-accent/15"
              >
                <input
                  type="radio"
                  value={role.code}
                  className="mt-0.5 size-4 accent-[var(--accent)]"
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
          </fieldset>
        ) : (
          <input type="hidden" {...form.register('role')} />
        )}
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Checkbox
              disabled={busy}
              aria-invalid={errors.acceptTerms ? true : undefined}
              aria-describedby={errors.acceptTerms ? 'accept-terms-error' : undefined}
              label={
                <>
                  I agree to the{' '}
                  <Link href="/legal#terms" target="_blank" className={legalLink}>
                    Terms
                  </Link>{' '}
                  and{' '}
                  <Link href="/legal#privacy" target="_blank" className={legalLink}>
                    Privacy policy
                  </Link>
                  , and I have read the{' '}
                  <Link href="/legal#risk" target="_blank" className={legalLink}>
                    Risk disclosure
                  </Link>
                  .
                </>
              }
              {...form.register('acceptTerms')}
            />
            {errors.acceptTerms?.message ? (
              <p id="accept-terms-error" role="alert" className="pl-[30px] text-sm text-down">
                {errors.acceptTerms.message}
              </p>
            ) : null}
          </div>
          <Checkbox
            disabled={busy}
            label="Email me product updates and early access to new modules (optional)."
            {...form.register('marketing')}
          />
        </div>
        <SubmitButton busy={busy} busyLabel="Creating account…">
          Create account
        </SubmitButton>
      </form>
    </div>
  );
}
