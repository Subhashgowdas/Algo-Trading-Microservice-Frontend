'use client';

import { loginSchema } from '@algotrade/domain/auth';
import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { PasswordInput } from '@algotrade/ui/password-input';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { applyActionResult } from '@/features/auth/form-errors';

import { loginAction } from '../actions';

type Values = z.input<typeof loginSchema>;

export function LoginForm({ next, notice }: { next: string; notice?: string | undefined }) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onSubmit', // no errors while the user is still moving between fields
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting, isSubmitSuccessful } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await loginAction(values, next);
    const message = applyActionResult(form, result);
    if (message) {
      setFormError(message);
      form.resetField('password', { keepError: true });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {notice && !formError ? <Alert tone="info">{notice}</Alert> : null}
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
      <FormField
        label="Password"
        error={errors.password?.message}
        labelAside={
          <Link href="/forgot-password" className="text-xs text-accent hover:underline">
            Forgot password?
          </Link>
        }
      >
        <PasswordInput autoComplete="current-password" {...form.register('password')} />
      </FormField>
      <Button type="submit" size="lg" loading={isSubmitting || (isSubmitSuccessful && !formError)}>
        Sign in
      </Button>
    </form>
  );
}
