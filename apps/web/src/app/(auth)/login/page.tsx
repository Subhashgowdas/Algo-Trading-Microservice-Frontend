import { safeReturnPath } from '@algotrade/domain/auth';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthCard } from '@/features/auth/auth-card';
import { getSession } from '@/server/session/current';

import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams;
  const next = safeReturnPath(params.next);
  if (await getSession()) redirect(next as '/app');

  const notice =
    params.reset === '1'
      ? 'Password changed. Sign in with the new password.'
      : params.expired === '1'
        ? 'Your session ended. Sign in again to continue.'
        : params.signedOut === '1'
          ? 'You are signed out.'
          : undefined;

  return (
    <AuthCard
      title="Sign in"
      description="Welcome back to your trading terminal."
      footer={
        <>
          New here?{' '}
          <Link href="/register" className="text-accent hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={next} notice={notice} />
    </AuthCard>
  );
}
