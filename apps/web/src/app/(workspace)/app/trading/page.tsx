import type { Metadata } from 'next';

import { BrokerSessionWatch } from '@/features/brokers/session-watch';
import { UserMenu } from '@/features/shell/user-menu';
import { TradingWorkspace } from '@/features/workspace/trading-workspace';
import { requireSession } from '@/server/session/current';
import {
  canManageRoles,
  canManageTradingDefaults,
  canPlaceOrders,
  isBrokerAdmin,
} from '@/server/session/scopes';

export const metadata: Metadata = { title: 'Trading' };

/**
 * The trading workspace, full screen and outside the app shell (no sidebar): indices, watchlist,
 * dashboard, plans and rules. Anyone signed in may look; planning and placing trades needs
 * permission broker:trade.
 */
export default async function TradingPage() {
  const { session } = await requireSession('/app/trading');
  return (
    <TradingWorkspace
      canTrade={canPlaceOrders(session)}
      account={
        <>
          <BrokerSessionWatch userId={session.userId} />
          <UserMenu
            email={session.email}
            canEditBrokers={isBrokerAdmin(session)}
            canManageRoles={canManageRoles(session)}
            canManageTradingDefaults={canManageTradingDefaults(session)}
          />
        </>
      }
    />
  );
}
