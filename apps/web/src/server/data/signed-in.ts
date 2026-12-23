import 'server-only';

import { redirect } from 'next/navigation';

import { SessionRequiredError } from '../backend';

/**
 * Runs a page's data load. If the session ends while loading (for example the refresh token was
 * revoked from another browser), the user is told on /session-expired, signs in again and comes
 * back to `returnTo`.
 * Other errors reach the nearest error.tsx.
 */
export async function loadSignedIn<T>(load: () => Promise<T>, returnTo: string): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof SessionRequiredError) {
      redirect(`/session-expired?next=${encodeURIComponent(returnTo)}`);
    }
    throw error;
  }
}
