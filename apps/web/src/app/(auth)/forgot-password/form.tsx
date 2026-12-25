'use client';

import { forgotPasswordSchema } from '@algotrade/domain/auth';
import { Alert } from '@algotrade/ui/alert';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { applyActionResult } from '@/features/auth/form-errors';
import { authInputClass, authLabelClass, SubmitButton, TextLink } from '@/features/auth/ui';

import { forgotPasswordAction } from '../actions';

type Values = z.input<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values, unknown, z.output<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const message = applyActionResult(form, await forgotPasswordAction(values));
    if (message) setFormError(message);
  });

  const busy = isSubmitting || (isSubmitSuccessful && !formError);

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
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
      <SubmitButton busy={busy} busyLabel="Sending…">
        Send reset code
      </SubmitButton>
      <p className="text-center text-sm text-fg-muted">
        Remembered it? <TextLink href="/login">Sign in</TextLink>
      </p>
    </form>
  );
}
