import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { isPast } from '@/features/auth/time';
import { AuthScreen } from '@/features/auth/ui';
import { readFlow } from '@/server/auth/flow';

import { TwoFactorForm } from './two-factor-form';

export const metadata: Metadata = { title: 'Two-factor verification' };

export default async function TwoFactorPage() {
  const flow = await readFlow('challenge');
  if (!flow || isPast(flow.expiresAt)) redirect('/login?timeout=1');
  if (flow.purpose === '2fa-setup') redirect('/signup/2fa-setup');

  return (
    <AuthScreen
      title="Two-factor verification"
      back={{ href: '/login', label: 'Back to sign in' }}
      description={
        <>
          Enter the 6-digit code from your authenticator app for{' '}
          <strong className="font-medium text-fg">{flow.email}</strong>.
        </>
      }
      footnote="Lost access to your authenticator? Sign in with one of the backup codes you saved when you set it up. Without them, ask the administrator to reset two-factor for your account."
    >
      <TwoFactorForm trustDevice={flow.trustDevice} />
    </AuthScreen>
  );
}
