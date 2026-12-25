import { ApiError } from '@algotrade/domain/problem';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { login, verifyResetCode } from './auth';

const client = { userAgent: 'test', ip: '203.0.113.7' };
const credentials = { email: 'a@example.com', password: 'wrong', trustToken: undefined };

afterEach(() => vi.unstubAllGlobals());

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json', ...headers },
        }),
      ),
    ),
  );
}

/** An unsigned JWT: the BFF only reads the claims of tokens auth-service just issued. */
function jwt(claims: Record<string, unknown>): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'none' })}.${part(claims)}.sig`;
}

describe('auth-service errors', () => {
  it('keeps the code, detail and attempts left of a problem response', async () => {
    respond(
      401,
      {
        status: 401,
        code: 'INVALID_CREDENTIALS',
        detail: 'Invalid email or password',
        requestId: 'r-1',
        attemptsLeft: 2,
      },
      { 'content-type': 'application/problem+json' },
    );
    const error = await login(credentials, client).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem).toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      detail: 'Invalid email or password',
      requestId: 'r-1',
      attemptsLeft: 2,
    });
  });

  it('reports an unreachable service as a network error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('fetch failed'))),
    );
    const error = await login(credentials, client).catch((e: unknown) => e);
    expect((error as ApiError).problem).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});

describe('sign-in outcomes', () => {
  it('reads a two-factor challenge', async () => {
    respond(200, {
      next: '2fa',
      challengeToken: 'challenge-1',
      challengeExpiresAt: '2026-12-23T10:10:00Z',
    });
    await expect(login(credentials, client)).resolves.toEqual({
      next: '2fa',
      challengeToken: 'challenge-1',
      expiresAt: Date.parse('2026-12-23T10:10:00Z'),
    });
  });

  it('reads the tokens and the trust grant of a finished sign-in', async () => {
    const accessToken = jwt({ sub: '7', email: 'a@example.com', exp: 1_800_000_000 });
    respond(
      200,
      {
        next: 'app',
        accessToken,
        sessionId: 's-1',
        trustToken: 'trust-1',
        trustExpiresAt: '2027-01-22T10:00:00Z',
      },
      { 'set-cookie': 'refresh_token=refresh-1; Path=/api/auth; HttpOnly; Secure' },
    );
    const outcome = await login(credentials, client);
    expect(outcome).toMatchObject({
      next: 'app',
      tokens: { accessToken, refreshToken: 'refresh-1', authSessionId: 's-1', userId: 7 },
      trust: { token: 'trust-1', expiresAt: '2027-01-22T10:00:00Z' },
    });
  });

  it('refuses a challenge without its token', async () => {
    respond(200, { next: '2fa-setup' });
    const error = await login(credentials, client).catch((e: unknown) => e);
    expect((error as ApiError).problem).toMatchObject({ status: 502 });
  });
});

describe('password reset', () => {
  it('returns the reset token and when it expires', async () => {
    respond(200, { resetToken: 'reset-1', expiresAt: '2026-12-23T10:15:00Z' });
    await expect(
      verifyResetCode({ email: 'a@example.com', code: '123456' }, client),
    ).resolves.toEqual({
      resetToken: 'reset-1',
      expiresAt: Date.parse('2026-12-23T10:15:00Z'),
    });
  });
});
