import type { ReactNode } from 'react';

import { SettingsTabs } from '@/features/shell/settings-tabs';

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="grid gap-4">
        <h1 className="text-lg font-semibold tracking-tight">Settings</h1>
        <SettingsTabs />
      </div>
      {children}
    </div>
  );
}
