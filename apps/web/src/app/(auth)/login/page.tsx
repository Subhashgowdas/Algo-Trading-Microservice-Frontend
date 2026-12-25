import { safeReturnPath } from '@algotrade/domain/auth';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthScreen, TextLink } from '@/features/auth/ui';
import { getSession } from '@/server/session/current';

import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

const NOTICES: Record<string, string> = {
  reset: 'Password changed. Sign in with the new password.',
  expired: 'Your session ended. Sign in again to continue.',
  signedOut: 'You are signed out.',
  timeout: 'That sign-in took too long. Sign in again to get a new code.',
};

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams;
  const next = safeReturnPath(params.next);
  if (await getSession()) redirect(next as '/app');

  const notice = Object.keys(NOTICES).find((key) => params[key] === '1');

  return (
    <AuthScreen
      title="Welcome back"
      description="Sign in to your trading workspace."
      topLink={
        <span>
          New to AlgoTrade? <TextLink href="/signup">Create an account</TextLink>
        </span>
      }
      footnote="Two-factor authentication is required on every sign-in, unless you trust this browser. Sessions end daily at 06:00 IST."
    >
      <LoginForm next={next} notice={notice ? NOTICES[notice] : undefined} />
    </AuthScreen>
  );
}
