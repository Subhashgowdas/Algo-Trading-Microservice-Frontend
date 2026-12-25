import type { Metadata } from 'next';

import { AuthScreen } from '@/features/auth/ui';

import { ForgotPasswordForm } from './form';

export const metadata: Metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  return (
    <AuthScreen
      title="Reset your password"
      back={{ href: '/login', label: 'Back to sign in' }}
      description="Enter the email on your account. If it matches, we'll send a 6-digit code to reset your password."
      footnote="For privacy, we show the same message whether or not the email has an account."
    >
      <ForgotPasswordForm />
    </AuthScreen>
  );
}
