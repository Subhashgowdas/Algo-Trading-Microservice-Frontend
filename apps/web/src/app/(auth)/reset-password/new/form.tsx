'use client';

import { firstUnmetPasswordRule, newPasswordFormSchema } from '@algotrade/domain/auth';
import { Alert } from '@algotrade/ui/alert';
import { FormField } from '@algotrade/ui/form-field';
import { PasswordInput } from '@algotrade/ui/password-input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';

import { FLOW_EXPIRED } from '@/features/auth/flow-expired';
import { applyActionResult } from '@/features/auth/form-errors';
import { PasswordChecklist } from '@/features/auth/password-checklist';
import { authInputClass, authLabelClass, PrimaryLink, SubmitButton } from '@/features/auth/ui';

import { resetPasswordAction } from '../../actions';

type Values = z.input<typeof newPasswordFormSchema>;

export function NewPasswordForm({ email }: { email: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const [ended, setEnded] = useState<string | null>(null);
  const form = useForm<Values, unknown, z.output<typeof newPasswordFormSchema>>({
    resolver: zodResolver(newPasswordFormSchema),
    defaultValues: { password: '', confirmPassword: '' },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;
  const [password = '', confirm = ''] = useWatch({
    control: form.control,
    name: ['password', 'confirmPassword'],
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await resetPasswordAction(values);
    if (result && !result.ok && result.code === FLOW_EXPIRED) {
      setEnded(result.error);
      return;
    }
    const message = applyActionResult(form, result);
    if (message) setFormError(message);
  });

  if (ended) {
    return (
      <div className="grid gap-5">
        <Alert tone="error">{ended}</Alert>
        <PrimaryLink href="/forgot-password">Ask for a new code</PrimaryLink>
      </div>
    );
  }

  const busy = isSubmitting || (isSubmitSuccessful && !formError);
  const mismatch = confirm.length > 0 && confirm !== password;
  // The button waits until every rule passes and both fields match (AUTH_SPEC §10).
  const ready = !firstUnmetPasswordRule(password) && password === confirm;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {/* Lets password managers save the new password for the right account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <div className="grid gap-3">
        <FormField
          label="New password"
          error={errors.password?.message}
          labelClassName={authLabelClass}
        >
          <PasswordInput
            autoComplete="new-password"
            autoFocus
            className={authInputClass}
            disabled={busy}
            {...form.register('password')}
          />
        </FormField>
        <PasswordChecklist value={password} serverChecks={['Not used before']} />
      </div>
      <FormField
        label="Confirm new password"
        error={
          errors.confirmPassword?.message ?? (mismatch ? "The passwords don't match" : undefined)
        }
        labelClassName={authLabelClass}
      >
        <PasswordInput
          autoComplete="new-password"
          className={authInputClass}
          disabled={busy}
          {...form.register('confirmPassword')}
        />
      </FormField>
      <SubmitButton busy={busy} busyLabel="Updating…" disabled={!ready}>
        Update password
      </SubmitButton>
    </form>
  );
}
