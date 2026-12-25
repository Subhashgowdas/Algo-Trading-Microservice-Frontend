import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthScreen, TextLink } from '@/features/auth/ui';
import { getSession } from '@/server/session/current';
import { signupRoles } from '@/server/upstream/auth';

import { SignupForm } from './signup-form';

export const metadata: Metadata = { title: 'Create your account' };

export default async function SignupPage() {
  if (await getSession()) redirect('/app');
  const roles = await signupRoles();

  return (
    <AuthScreen
      title="Create your account"
      description="Start free in paper mode. No broker needed to begin."
      topLink={
        <span>
          Already have an account? <TextLink href="/login">Sign in</TextLink>
        </span>
      }
      footnote="AlgoTrade is a technology platform, not a broker or adviser. Your data is handled as our privacy policy describes."
    >
      <SignupForm roles={roles} />
    </AuthScreen>
  );
}
