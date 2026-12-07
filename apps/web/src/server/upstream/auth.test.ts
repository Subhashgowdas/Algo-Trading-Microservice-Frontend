import { ApiError } from '@algotrade/domain/problem';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { login } from './auth';

const client = { userAgent: 'test', ip: '203.0.113.7' };

afterEach(() => vi.unstubAllGlobals());

describe('auth-service errors', () => {
  it('keeps the code and detail of a problem response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              status: 401,
              code: 'INVALID_CREDENTIALS',
              detail: 'Invalid email or password',
              requestId: 'r-1',
            }),
            { status: 401, headers: { 'content-type': 'application/problem+json' } },
          ),
        ),
      ),
    );
    const error = await login('a@example.com', 'wrong', client).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem).toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      detail: 'Invalid email or password',
      requestId: 'r-1',
    });
  });

  it('reports an unreachable service as a network error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('fetch failed'))),
    );
    const error = await login('a@example.com', 'x', client).catch((e: unknown) => e);
    expect((error as ApiError).problem).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
