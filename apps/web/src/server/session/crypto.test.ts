import { randomBytes } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { hashSessionId, isWellFormedSessionId, newSessionId, open, seal } from './crypto';

const key = randomBytes(32);

describe('session ids', () => {
  it('are 256-bit base64url and accepted by the cookie check', () => {
    const id = newSessionId();
    expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isWellFormedSessionId(id)).toBe(true);
    expect(newSessionId()).not.toBe(id);
  });

  it('reject anything else before touching Redis', () => {
    expect(isWellFormedSessionId(undefined)).toBe(false);
    expect(isWellFormedSessionId('short')).toBe(false);
    expect(isWellFormedSessionId(`${'a'.repeat(42)}*`)).toBe(false);
  });

  it('are stored as a hash', () => {
    expect(hashSessionId('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('seal/open', () => {
  it('round-trips', () => {
    const sealed = seal('{"accessToken":"secret"}', key, 'web:sess:1');
    expect(sealed).not.toContain('secret');
    expect(open(sealed, key, 'web:sess:1')).toBe('{"accessToken":"secret"}');
  });

  it('refuses another key, another session (AAD) or a tampered value', () => {
    const sealed = seal('data', key, 'web:sess:1');
    expect(open(sealed, randomBytes(32), 'web:sess:1')).toBeNull();
    expect(open(sealed, key, 'web:sess:2')).toBeNull();
    const tampered = `${sealed.slice(0, -2)}${sealed.endsWith('A') ? 'B' : 'A'}A`;
    expect(open(tampered, key, 'web:sess:1')).toBeNull();
    expect(open('v0.abc', key, 'web:sess:1')).toBeNull();
    expect(open('garbage', key, 'web:sess:1')).toBeNull();
  });
});
