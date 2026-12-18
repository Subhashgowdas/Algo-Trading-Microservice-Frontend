import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthCard } from '@/features/auth/auth-card';
import { getSession } from '@/server/session/current';
import { signupRoles } from '@/server/upstream/auth';

import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Create account' };

export default async function RegisterPage() {
  if (await getSession()) redirect('/app');
  const roles = await signupRoles();
  return (
    <AuthCard
      title="Create your account"
      description="We email you a 6-digit code to confirm the address."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm roles={roles} />
    </AuthCard>
  );
}
