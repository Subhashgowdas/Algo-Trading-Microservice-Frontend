import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { CodeStep } from '@/features/auth/code-step';
import { minutesUntil } from '@/features/auth/time';
import { AuthScreen, Stepper, TextLink } from '@/features/auth/ui';
import { readFlow } from '@/server/auth/flow';

import { resendSignupCodeAction, verifySignupAction } from '../../actions';

export const metadata: Metadata = { title: 'Verify your email' };

export default async function VerifyEmailPage() {
  const flow = await readFlow('signup');
  if (!flow) redirect('/signup');
  const minutes = minutesUntil(flow.codeExpiresAt);

  return (
    <AuthScreen
      title="Check your email"
      back={{ href: '/signup', label: 'Back' }}
      above={<Stepper current={1} />}
      description={
        <>
          We sent a 6-digit code to <strong className="font-medium text-fg">{flow.email}</strong>.
          It expires in {minutes} minute{minutes === 1 ? '' : 's'}.
        </>
      }
      footnote="Next you'll set up two-factor authentication, then connect a broker whenever you're ready to go live."
    >
      <CodeStep
        label="Verification code"
        submitLabel="Verify email"
        busyLabel="Checking…"
        verify={verifySignupAction}
        resend={resendSignupCodeAction}
        resendAt={flow.resendAt}
        restart={{ href: '/signup', label: 'Start again' }}
        below={
          <p className="text-sm text-fg-muted">
            Wrong address? <TextLink href="/signup">Change email</TextLink>
          </p>
        }
      />
    </AuthScreen>
  );
}
