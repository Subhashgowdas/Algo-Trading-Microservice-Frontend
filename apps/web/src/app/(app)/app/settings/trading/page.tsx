import type { Metadata } from 'next';

import { TradingRules } from '@/features/trading-settings/trading-settings';
import { requireSession } from '@/server/session/current';
import { canSetOwnTradingSettings } from '@/server/session/scopes';

export const metadata: Metadata = { title: 'Trading rules' };

/** Everyone sees the rules that bind them; changing them needs permission settings:own. */
export default async function TradingRulesPage() {
  const { session } = await requireSession('/app/settings/trading');
  return <TradingRules canEdit={canSetOwnTradingSettings(session)} />;
}
