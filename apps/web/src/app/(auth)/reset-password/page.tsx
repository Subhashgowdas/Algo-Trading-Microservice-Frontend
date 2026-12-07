import { emailSchema } from '@algotrade/domain/auth';
import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthCard } from '@/features/auth/auth-card';

import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = { title: 'Set a new password' };

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { email } = await searchParams;
  const parsed = emailSchema.safeParse(email);
  return (
    <AuthCard
      title="Set a new password"
      description={
        parsed.success
          ? `Enter the code we sent to ${parsed.data} and choose a new password.`
          : 'Enter your email, the code from the reset email, and a new password.'
      }
      footer={
        <Link href="/forgot-password" className="text-accent hover:underline">
          Need a new code?
        </Link>
      }
    >
      <ResetPasswordForm email={parsed.success ? parsed.data : ''} />
    </AuthCard>
  );
}
