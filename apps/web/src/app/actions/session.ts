'use server';

import { redirect } from 'next/navigation';

import { clearSessionCookie, getSession } from '@/server/session/current';
import { destroyAllSessions, destroySession } from '@/server/session/store';
import { withAccessToken } from '@/server/backend';
import * as auth from '@/server/upstream/auth';

/** Signs this browser out. Always succeeds locally, even if auth-service is unreachable. */
export async function logoutAction(): Promise<never> {
  const current = await getSession();
  if (current) {
    await auth.logout(current.session.refreshToken);
    await destroySession(current.id, current.session.userId);
  }
  await clearSessionCookie();
  redirect('/login?signedOut=1');
}

/** Signs out every browser: auth-service revokes all refresh tokens, and all web sessions go. */
export async function logoutEverywhereAction(): Promise<never> {
  const current = await getSession();
  if (current) {
    try {
      await withAccessToken((token) => auth.logoutAll(token), current);
    } catch (error) {
      console.error('logout-all at auth-service failed; removing local sessions anyway', error);
    }
    await destroyAllSessions(current.session.userId);
  }
  await clearSessionCookie();
  redirect('/login?signedOut=1');
}
