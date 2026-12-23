import 'server-only';

import { randomUUID } from 'node:crypto';

import { ApiError, ProblemCode } from '@algotrade/domain/problem';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { clientInfo } from '../client-info';
import { serverEnv } from '../env';
import { redis } from '../redis';
import { refresh } from '../upstream/auth';
import { hashSessionId, isWellFormedSessionId } from './crypto';
import { destroySession, readSession, saveSession, type WebSession } from './store';

export interface CurrentSession {
  id: string;
  session: WebSession;
}

/** Refresh the access token when it has less than this left. */
const REFRESH_MARGIN_MS = 60_000;
const LOCK_TTL_MS = 10_000;
const LOCK_WAIT_MS = 3_000;

// ---------------------------------------------------------------- cookie

/** Set in a Server Action or Route Handler (Server Components cannot set cookies). */
export async function setSessionCookie(id: string): Promise<void> {
  const env = serverEnv();
  (await cookies()).set(env.sessionCookieName, id, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax', // sent on top-level navigation (links from email, the broker redirect), not on cross-site POSTs
    path: '/',
    maxAge: env.maxAgeSeconds,
    priority: 'high',
  });
}

export async function clearSessionCookie(): Promise<void> {
  const env = serverEnv();
  (await cookies()).set(env.sessionCookieName, '', {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

// ---------------------------------------------------------------- read

/** The signed-in session of this request, or null. Cached per request. */
export const getSession = cache(async (): Promise<CurrentSession | null> => {
  const id = (await cookies()).get(serverEnv().sessionCookieName)?.value;
  if (!isWellFormedSessionId(id)) return null;
  const session = await readSession(id);
  return session ? { id, session } : null;
});

/**
 * For pages behind sign-in: the session, or a redirect that comes back here after sign-in. A
 * browser that still has the cookie had a session that ended (daily cutoff, idle timeout, signed
 * out elsewhere): it is told so on /session-expired; any other goes straight to /login.
 */
export async function requireSession(returnTo = '/app'): Promise<CurrentSession> {
  const current = await getSession();
  if (!current) {
    const hadSession = (await cookies()).has(serverEnv().sessionCookieName);
    const next = encodeURIComponent(returnTo);
    redirect(hadSession ? `/session-expired?next=${next}` : `/login?next=${next}`);
  }
  return current;
}

// ---------------------------------------------------------------- access token

const inflight = new Map<string, Promise<WebSession | null>>();

/**
 * A valid access token for the session, refreshed first when it is about to expire. Null means the
 * session is over (refresh token revoked or expired): the caller signs the user out.
 */
export async function accessToken(current: CurrentSession, force = false): Promise<string | null> {
  const { id, session } = current;
  if (!force && session.accessExpiresAt - Date.now() > REFRESH_MARGIN_MS) {
    return session.accessToken;
  }
  const refreshed = await refreshOnce(id, force ? session.accessToken : undefined);
  if (refreshed) current.session = refreshed;
  return refreshed?.accessToken ?? null;
}

/**
 * One refresh per session at a time: in this process (shared promise) and across instances (a
 * Redis lock). Every refresh rotates the refresh token, so two parallel refreshes would race.
 */
function refreshOnce(id: string, staleToken: string | undefined): Promise<WebSession | null> {
  const key = hashSessionId(id);
  let pending = inflight.get(key);
  if (!pending) {
    pending = refreshWithLock(id, staleToken).finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  return pending;
}

const RELEASE_LOCK =
  "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end";

async function refreshWithLock(
  id: string,
  staleToken: string | undefined,
): Promise<WebSession | null> {
  const lockKey = `web:sess-lock:${hashSessionId(id)}`;
  const owner = randomUUID();
  const locked = await redis().set(lockKey, owner, 'PX', LOCK_TTL_MS, 'NX');

  if (locked !== 'OK') {
    // Another instance is refreshing this session: wait for its result.
    const deadline = Date.now() + LOCK_WAIT_MS;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const latest = await readSession(id);
      if (!latest) return null;
      if (isFresh(latest, staleToken)) return latest;
    }
    return readSession(id);
  }

  try {
    const latest = await readSession(id);
    if (!latest) return null;
    if (isFresh(latest, staleToken)) return latest; // refreshed just before we got the lock

    try {
      const tokens = await refresh(latest.refreshToken, await clientInfo());
      const updated: WebSession = {
        ...latest,
        accessToken: tokens.accessToken,
        accessExpiresAt: tokens.accessExpiresAt,
        refreshToken: tokens.refreshToken,
        authSessionId: tokens.authSessionId,
      };
      await saveSession(id, updated);
      return updated;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await destroySession(id, latest.userId); // revoked, expired, or ended from another browser
        return null;
      }
      throw error;
    }
  } finally {
    await redis().eval(RELEASE_LOCK, 1, lockKey, owner);
  }
}

function isFresh(session: WebSession, staleToken: string | undefined): boolean {
  if (staleToken !== undefined && session.accessToken === staleToken) return false;
  return session.accessExpiresAt - Date.now() > REFRESH_MARGIN_MS;
}

/** True for upstream errors that mean "this access token is not accepted" (retry after a refresh). */
export function isTokenRejected(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    (error.code === ProblemCode.InvalidToken || error.code === ProblemCode.AuthenticationRequired)
  );
}
