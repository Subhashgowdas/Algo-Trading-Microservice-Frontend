import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PlatformKillSwitch } from '@/features/paper-trading/platform-kill-switch';
import { TradingDefaultsAdmin } from '@/features/trading-settings/trading-settings';
import { requireSession } from '@/server/session/current';
import { canManageRoles, canManageTradingDefaults } from '@/server/session/scopes';

export const metadata: Metadata = { title: 'Trading defaults' };

/** Needs permission settings:defaults: hidden from others, and order-service checks it on every call. */
export default async function TradingDefaultsPage() {
  const { session } = await requireSession('/app/admin/trading-defaults');
  if (!canManageTradingDefaults(session)) notFound();
  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Trading defaults</h1>
        <p className="text-sm text-fg-muted">
          The risk and discipline rules for each role. Traders may change the ones you leave open to
          them.
        </p>
      </div>
      <PlatformKillSwitch />
      <TradingDefaultsAdmin canListRoles={canManageRoles(session)} />
    </div>
  );
}
