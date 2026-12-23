import 'server-only';

import { getSession, setSessionCookie } from '../session/current';
import { createSession, destroySession } from '../session/store';
import { logout, type SignedIn } from '../upstream/auth';
import { writeTrustToken } from './flow';

/**
 * Signed in at auth-service: creates the web session, sets its cookie and, if this browser is now
 * trusted, the trust cookie. A session this browser already had is ended first (signing in again
 * replaces it). Server Actions only.
 */
export async function startWebSession({ tokens, trust }: SignedIn, email: string): Promise<void> {
  const existing = await getSession();
  if (existing) {
    await logout(existing.session.refreshToken);
    await destroySession(existing.id, existing.session.userId);
  }
  const { id } = await createSession({
    userId: tokens.userId,
    email: tokens.email || email,
    authSessionId: tokens.authSessionId,
    accessToken: tokens.accessToken,
    accessExpiresAt: tokens.accessExpiresAt,
    refreshToken: tokens.refreshToken,
  });
  await setSessionCookie(id);
  if (trust) await writeTrustToken(trust.token, trust.expiresAt);
}
