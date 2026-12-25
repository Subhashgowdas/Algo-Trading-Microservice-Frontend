import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthScreen, Stepper } from '@/features/auth/ui';
import { readFlow } from '@/server/auth/flow';

import { SavedCodesForm } from './saved-codes-form';

export const metadata: Metadata = { title: 'Save your backup codes' };

/** Right after two-factor is turned on: the backup codes, shown this once. */
export default async function BackupCodesPage() {
  const flow = await readFlow('backup-codes');
  if (!flow) redirect('/app'); // already saved, or opened directly

  return (
    <AuthScreen
      title="Save your backup codes"
      above={flow.source === 'signup' ? <Stepper current={2} /> : undefined}
      description="Two-factor authentication is on. Each backup code signs you in once if your phone is not at hand. They are not shown again."
    >
      <SavedCodesForm codes={flow.codes} />
    </AuthScreen>
  );
}
