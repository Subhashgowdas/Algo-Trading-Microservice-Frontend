import { ApiError, ProblemCode } from '@algotrade/domain/problem';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { isPast } from '@/features/auth/time';
import { AuthScreen, Stepper } from '@/features/auth/ui';
import { readFlow } from '@/server/auth/flow';
import { qrDataUri } from '@/server/auth/qr';
import { clientInfo } from '@/server/client-info';
import { twoFactorSetup, type TwoFactorSetup } from '@/server/upstream/auth';

import { SetupForm } from './setup-form';

export const metadata: Metadata = { title: 'Set up two-factor authentication' };

/**
 * Adding the authenticator app: after sign-up, and at the first sign-in of an account that has
 * none yet. auth-service keeps one secret per challenge, so reloading shows the same QR code.
 */
export default async function TwoFactorSetupPage() {
  const flow = await readFlow('challenge');
  if (!flow || isPast(flow.expiresAt)) redirect('/login?timeout=1');
  if (flow.purpose === '2fa') redirect('/login/2fa');

  let setup: TwoFactorSetup;
  try {
    setup = await twoFactorSetup(flow.challengeToken, await clientInfo());
  } catch (error) {
    if (error instanceof ApiError && error.code === ProblemCode.ChallengeExpired) {
      redirect('/login?timeout=1');
    }
    throw error;
  }
  const qr = await qrDataUri(setup.otpauthUri);
  const fromSignup = flow.source === 'signup';

  return (
    <AuthScreen
      title="Set up two-factor authentication"
      above={fromSignup ? <Stepper current={2} /> : undefined}
      back={fromSignup ? undefined : { href: '/login', label: 'Back to sign in' }}
      description={
        fromSignup
          ? 'Every AlgoTrade account signs in with a code from an authenticator app, so a stolen password alone cannot place orders.'
          : 'Your account now needs a code from an authenticator app at sign-in. It takes a minute.'
      }
    >
      <SetupForm
        qr={qr}
        secret={setup.secret}
        account={setup.account || flow.email}
        trustDevice={flow.trustDevice}
      />
    </AuthScreen>
  );
}
