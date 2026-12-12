'use client';

import { resetPasswordSchema } from '@algotrade/domain/auth';
import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { CodeInput } from '@algotrade/ui/code-input';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { PasswordInput } from '@algotrade/ui/password-input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { applyActionResult } from '@/features/auth/form-errors';

import { resetPasswordAction } from '../actions';

type Values = z.input<typeof resetPasswordSchema>;

export function ResetPasswordForm({ email }: { email: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values, unknown, z.output<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email, token: '', newPassword: '', confirmPassword: '' },
    mode: 'onSubmit', // no errors while the user is still moving between fields
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;

  const onSubmit = form.handleSubmit(
    async (values) => {
      setFormError(null);
      const result = await resetPasswordAction(values);
      setFormError(applyActionResult(form, result));
    },
    // Invalid input: drop the previous server error so it is not shown next to the new field error.
    () => setFormError(null),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {email ? (
        <input type="hidden" {...form.register('email')} />
      ) : (
        <FormField label="Email" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="username"
            inputMode="email"
            {...form.register('email')}
          />
        </FormField>
      )}
      <FormField label="6-digit code" error={errors.token?.message}>
        <CodeInput autoFocus {...form.register('token')} />
      </FormField>
      <FormField
        label="New password"
        error={errors.newPassword?.message}
        hint="At least 8 characters."
      >
        <PasswordInput autoComplete="new-password" {...form.register('newPassword')} />
      </FormField>
      <FormField label="Confirm new password" error={errors.confirmPassword?.message}>
        <PasswordInput autoComplete="new-password" {...form.register('confirmPassword')} />
      </FormField>
      <Button type="submit" size="lg" loading={isSubmitting || (isSubmitSuccessful && !formError)}>
        Set new password
      </Button>
      <p className="text-xs text-fg-subtle">
        Setting a new password signs you out on every device.
      </p>
    </form>
  );
}
