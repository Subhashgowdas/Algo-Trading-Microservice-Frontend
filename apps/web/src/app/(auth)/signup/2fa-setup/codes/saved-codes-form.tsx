'use client';

import { useState } from 'react';

import { BackupCodes } from '@/features/auth/backup-codes';
import { Checkbox, SubmitButton } from '@/features/auth/ui';

import { finishTwoFactorSetupAction } from '../../../actions';

export function SavedCodesForm({ codes }: { codes: string[] }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        void finishTwoFactorSetupAction(); // redirects into the app
      }}
    >
      <BackupCodes codes={codes} />
      <Checkbox
        label="I've saved my backup codes somewhere safe"
        checked={saved}
        onChange={(event) => setSaved(event.target.checked)}
      />
      <SubmitButton busy={busy} busyLabel="Opening AlgoTrade…" disabled={!saved}>
        Continue
      </SubmitButton>
    </form>
  );
}
