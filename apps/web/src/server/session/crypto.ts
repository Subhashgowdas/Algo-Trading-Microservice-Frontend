import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Session ids and encrypted session payloads.
 *
 * - The browser holds a random 256-bit id; Redis keys use its SHA-256, so a Redis dump does not
 *   reveal ids that could be replayed as cookies.
 * - The session (which holds the user's tokens) is AES-256-GCM encrypted with a server key and
 *   bound to its Redis key (AAD), so it cannot be read from Redis or moved to another session.
 */

const IV_BYTES = 12;
const TAG_BYTES = 16;
const VERSION = 'v1';

export function newSessionId(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionId(id: string): string {
  return createHash('sha256').update(id).digest('hex');
}

/** A session id from a cookie: 43 base64url characters, anything else is rejected unread. */
export function isWellFormedSessionId(value: string | undefined): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function seal(plaintext: string, key: Buffer, aad: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad));
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, body, cipher.getAuthTag()]).toString('base64url')}`;
}

/** Null when the value was not sealed with this key and AAD (tampered, other key, other session). */
export function open(sealed: string, key: Buffer, aad: string): string | null {
  const [version, payload] = sealed.split('.', 2);
  if (version !== VERSION || !payload) return null;
  const raw = Buffer.from(payload, 'base64url');
  if (raw.length < IV_BYTES + TAG_BYTES) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, IV_BYTES));
    decipher.setAAD(Buffer.from(aad));
    decipher.setAuthTag(raw.subarray(raw.length - TAG_BYTES));
    return Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES, raw.length - TAG_BYTES)),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}
