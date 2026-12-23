import 'server-only';

import { randomBytes } from 'node:crypto';

import { serverEnv } from '../env';
import { redis } from '../redis';
import { hashSessionId, newSessionId, open, seal } from './crypto';
import { nextCutoff } from './cutoff';

/**
 * Web sessions in Redis. The browser only has the session id (HttpOnly cookie); the tokens the
 * BFF uses on the user's behalf live here, encrypted.
 */
export interface WebSession {
  v: 1;
  userId: number;
  email: string;
  /** auth-service's session id (Sessions page "this browser", logout of just this session). */
  authSessionId: string;
  accessToken: string;
  /** Epoch ms. */
  accessExpiresAt: number;
  refreshToken: string;
  /** Epoch ms. */
  createdAt: number;
  /** Epoch ms of the last request; drives the idle timeout. */
  lastSeenAt: number;
}

const SESSION_PREFIX = 'web:sess:';
const USER_INDEX_PREFIX = 'web:user-sess:';
/** Write lastSeenAt at most this often, so reads stay cheap. */
const TOUCH_INTERVAL_MS = 60_000;

let devKey: Buffer | undefined;

/** The key that encrypts server-side session data (also the sign-in flow cookie). */
export function encryptionKey(): Buffer {
  const env = serverEnv();
  if (env.sessionKey) return env.sessionKey;
  // Development without SESSION_ENCRYPTION_KEY: a random key per server start (sessions do not
  // survive a restart). Production refuses to start without one (see env.ts).
  if (!devKey) {
    devKey = randomBytes(32);
    console.warn('SESSION_ENCRYPTION_KEY not set: using a temporary key; sessions end on restart.');
  }
  return devKey;
}

const redisKey = (id: string) => SESSION_PREFIX + hashSessionId(id);
const userIndexKey = (userId: number) => USER_INDEX_PREFIX + userId;

/**
 * Seconds this session may still live: the idle timeout, capped by its absolute lifetime and by
 * the daily cutoff (the first one after sign-in).
 */
export function ttlSeconds(session: Pick<WebSession, 'createdAt'>, now: number): number {
  const env = serverEnv();
  let endsAt = session.createdAt + env.maxAgeSeconds * 1000;
  if (env.dailyCutoff) endsAt = Math.min(endsAt, nextCutoff(session.createdAt, env.dailyCutoff));
  return Math.min(env.idleTimeoutSeconds, Math.floor((endsAt - now) / 1000));
}

export async function createSession(
  data: Omit<WebSession, 'v' | 'createdAt' | 'lastSeenAt'>,
): Promise<{ id: string; session: WebSession }> {
  const now = Date.now();
  const id = newSessionId();
  const session: WebSession = { v: 1, ...data, createdAt: now, lastSeenAt: now };
  await write(id, session);
  const index = userIndexKey(session.userId);
  await redis()
    .multi()
    .sadd(index, hashSessionId(id))
    .expire(index, serverEnv().maxAgeSeconds)
    .exec();
  return { id, session };
}

export async function readSession(id: string): Promise<WebSession | null> {
  const k = redisKey(id);
  const sealed = await redis().get(k);
  if (!sealed) return null;
  const json = open(sealed, encryptionKey(), k);
  if (!json) {
    await redis().del(k); // unreadable (key rotated or tampered): treat as signed out
    return null;
  }
  const session = JSON.parse(json) as WebSession;
  const now = Date.now();
  if (session.v !== 1 || ttlSeconds(session, now) <= 0) {
    await destroySession(id, session.userId);
    return null;
  }
  if (now - session.lastSeenAt > TOUCH_INTERVAL_MS) {
    session.lastSeenAt = now;
    await write(id, session); // slides the idle timeout
  }
  return session;
}

export async function saveSession(id: string, session: WebSession): Promise<void> {
  await write(id, session);
}

export async function destroySession(id: string, userId?: number): Promise<void> {
  const hashed = hashSessionId(id);
  const pipeline = redis()
    .multi()
    .del(SESSION_PREFIX + hashed);
  if (userId !== undefined) pipeline.srem(userIndexKey(userId), hashed);
  await pipeline.exec();
}

/** "Sign out everywhere": every web session of the user. */
export async function destroyAllSessions(userId: number): Promise<void> {
  const index = userIndexKey(userId);
  const hashes = await redis().smembers(index);
  const pipeline = redis().multi();
  for (const hash of hashes) pipeline.del(SESSION_PREFIX + hash);
  pipeline.del(index);
  await pipeline.exec();
}

async function write(id: string, session: WebSession): Promise<void> {
  const ttl = ttlSeconds(session, Date.now());
  if (ttl <= 0) return;
  const k = redisKey(id);
  await redis().set(k, seal(JSON.stringify(session), encryptionKey(), k), 'EX', ttl);
}
