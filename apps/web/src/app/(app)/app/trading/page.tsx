import type { Metadata } from 'next';

import { PaperTrading } from '@/features/paper-trading/paper-trading';
import { requireSession } from '@/server/session/current';
import { canPlaceOrders } from '@/server/session/scopes';

export const metadata: Metadata = { title: 'Trading' };

/** Paper or a live broker. Anyone signed in may look; planning and placing trades needs permission broker:trade. */
export default async function PaperTradingPage() {
  const { session } = await requireSession('/app/trading');
  return <PaperTrading canTrade={canPlaceOrders(session)} />;
}
