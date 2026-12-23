import { CheckCircle2 } from 'lucide-react';
import type { Metadata } from 'next';

import { AuthScreen, IconTile, PrimaryLink, TextLink } from '@/features/auth/ui';

export const metadata: Metadata = { title: 'Password updated' };

export default function PasswordUpdatedPage() {
  return (
    <AuthScreen
      title="Password updated"
      above={
        <IconTile tone="up">
          <CheckCircle2 />
        </IconTile>
      }
      description="You've been signed out on all devices. Sign in with your new password to continue."
      footnote="We've also emailed you a confirmation of this change."
    >
      <div className="grid gap-5">
        <PrimaryLink href="/login?reset=1">Continue to sign in</PrimaryLink>
        <p className="text-sm text-fg-muted">
          Didn&apos;t make this change?{' '}
          <TextLink href="/forgot-password">Secure your account</TextLink> by resetting the password
          again right away.
        </p>
      </div>
    </AuthScreen>
  );
}
