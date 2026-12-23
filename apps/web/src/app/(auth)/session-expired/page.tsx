import { safeReturnPath } from '@algotrade/domain/auth';
import { Clock } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthScreen, IconTile, PrimaryLink } from '@/features/auth/ui';
import { getSession } from '@/server/session/current';

export const metadata: Metadata = { title: 'Session ended' };

/**
 * Where a page behind sign-in sends a browser whose session has ended (the daily 06:00 IST cutoff,
 * the idle timeout, or a sign-out from another browser).
 */
export default async function SessionExpiredPage({ searchParams }: PageProps<'/session-expired'>) {
  const next = safeReturnPath((await searchParams).next);
  if (await getSession()) redirect(next as '/app');
  const login = `/login?next=${encodeURIComponent(next)}`;

  return (
    <AuthScreen
      title="Your session has ended"
      above={
        <IconTile tone="warn">
          <Clock />
        </IconTile>
      }
      description="For your security, sessions end every day at 06:00 IST, in line with broker API sessions, and after a long time without activity. Sign in again to continue."
      footnote="Orders already placed with your broker, including stop-loss orders, stay active at the broker while you're signed out."
    >
      <PrimaryLink href={login as '/login'}>Sign in again</PrimaryLink>
    </AuthScreen>
  );
}
