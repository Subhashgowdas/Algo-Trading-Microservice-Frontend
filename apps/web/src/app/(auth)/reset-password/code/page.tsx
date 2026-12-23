import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { CodeStep } from '@/features/auth/code-step';
import { minutesUntil } from '@/features/auth/time';
import { AuthScreen } from '@/features/auth/ui';
import { readFlow } from '@/server/auth/flow';

import { resendResetCodeAction, verifyResetCodeAction } from '../../actions';

export const metadata: Metadata = { title: 'Enter your reset code' };

export default async function ResetCodePage() {
  const flow = await readFlow('reset-code');
  if (!flow) redirect('/forgot-password');
  const minutes = minutesUntil(flow.codeExpiresAt);

  return (
    <AuthScreen
      title="Enter your reset code"
      back={{ href: '/forgot-password', label: 'Use a different email' }}
      description={
        <>
          If <strong className="font-medium text-fg">{flow.email}</strong> has an account, a 6-digit
          code is on its way. It expires in {minutes} minute{minutes === 1 ? '' : 's'}.
        </>
      }
      footnote="5 wrong codes cancel this reset for 15 minutes."
    >
      <CodeStep
        label="Reset code"
        submitLabel="Continue"
        busyLabel="Checking…"
        verify={verifyResetCodeAction}
        resend={resendResetCodeAction}
        resendAt={flow.resendAt}
        restart={{ href: '/forgot-password', label: 'Ask for a new code' }}
        below={<p className="text-sm text-fg-subtle">Check spam if you don&apos;t see it.</p>}
      />
    </AuthScreen>
  );
}
