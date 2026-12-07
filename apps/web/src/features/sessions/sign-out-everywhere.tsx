'use client';

import { Button } from '@algotrade/ui/button';
import { toast } from '@algotrade/ui/toaster';

import { logoutEverywhereAction } from '@/app/actions/session';
import { ConfirmDialog } from '@/features/shared/confirm-dialog';

export function SignOutEverywhere() {
  return (
    <ConfirmDialog
      trigger={<Button variant="danger">Sign out everywhere</Button>}
      title="Sign out of every browser?"
      description="Ends all sessions, including this one. You will need to sign in again on each device."
      confirmLabel="Sign out everywhere"
      onConfirm={async () => {
        try {
          await logoutEverywhereAction(); // redirects to /login on success
        } catch (error) {
          // A redirect is reported as a thrown control-flow error; let Next handle it.
          if (isRedirect(error)) throw error;
          toast.error('Could not sign out everywhere. Please try again.');
          throw error;
        }
      }}
    />
  );
}

function isRedirect(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    String(error.digest).startsWith('NEXT_REDIRECT')
  );
}
