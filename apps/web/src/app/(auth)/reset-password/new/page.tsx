import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { isPast } from '@/features/auth/time';
import { AuthScreen } from '@/features/auth/ui';
import { readFlow } from '@/server/auth/flow';

import { NewPasswordForm } from './form';

export const metadata: Metadata = { title: 'Set a new password' };

export default async function NewPasswordPage() {
  const flow = await readFlow('reset-new');
  if (!flow || isPast(flow.expiresAt)) redirect('/forgot-password');

  return (
    <AuthScreen
      title="Set a new password"
      back={{ href: '/login', label: 'Back to sign in' }}
      description="Choose a password you haven't used on AlgoTrade before."
      footnote="Updating your password signs you out on every device and every trusted browser."
    >
      <NewPasswordForm email={flow.email} />
    </AuthScreen>
  );
}
