'use client';

import { forgotPasswordSchema } from '@algotrade/domain/auth';
import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { applyActionResult } from '@/features/auth/form-errors';

import { forgotPasswordAction } from '../actions';

type Values = z.input<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values, unknown, z.output<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    mode: 'onSubmit', // no errors while the user is still moving between fields
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await forgotPasswordAction(values);
    if (result.ok) {
      router.push(`/reset-password?email=${encodeURIComponent(result.data.email)}`);
    } else {
      setFormError(applyActionResult(form, result));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      <FormField label="Email" error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="username"
          autoFocus
          inputMode="email"
          {...form.register('email')}
        />
      </FormField>
      <Button type="submit" size="lg" loading={isSubmitting || (isSubmitSuccessful && !formError)}>
        Send code
      </Button>
    </form>
  );
}
