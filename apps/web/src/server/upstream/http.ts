import 'server-only';

import { ApiError, toProblem } from '@algotrade/domain/problem';

import { serverEnv } from '../env';

/** fetch with the upstream timeout; network failures become an ApiError (status 0 / 504). */
export async function upstreamFetch(
  input: Request | string | URL,
  init?: RequestInit,
): Promise<Response> {
  const signal = AbortSignal.timeout(serverEnv().upstreamTimeoutMs);
  try {
    // Request objects carry their own signal; combine it with the timeout.
    const request = input instanceof Request ? input : new Request(input, init);
    return await fetch(request, {
      signal: AbortSignal.any([signal, request.signal]),
      cache: 'no-store',
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    throw new ApiError(
      toProblem(timedOut ? 504 : 0, {
        code: timedOut ? 'UPSTREAM_TIMEOUT' : 'NETWORK_ERROR',
        detail: timedOut
          ? 'The service took too long to answer. Please try again.'
          : 'The service is unreachable. Please try again shortly.',
      }),
    );
  }
}

/**
 * The error body of a failed upstream response as an ApiError (never throws while reading).
 * Pass the body openapi-fetch already parsed (its `error`): the response body can be read only once.
 */
export async function errorFrom(response: Response, parsedBody?: unknown): Promise<ApiError> {
  let body = parsedBody;
  if (body === undefined) {
    try {
      body = await response.clone().json();
    } catch {
      body = undefined;
    }
  }
  const problem = toProblem(response.status, body);
  const retryAfter = Number(response.headers.get('retry-after'));
  if (problem.retryAfterSeconds === undefined && Number.isFinite(retryAfter) && retryAfter > 0) {
    problem.retryAfterSeconds = retryAfter;
  }
  return new ApiError(problem);
}

/** The value of one cookie from an upstream Set-Cookie list, or undefined. */
export function setCookieValue(response: Response, name: string): string | undefined {
  for (const header of response.headers.getSetCookie()) {
    const [pair] = header.split(';', 1);
    const eq = pair?.indexOf('=') ?? -1;
    if (pair && eq > 0 && pair.slice(0, eq).trim() === name) {
      const value = pair.slice(eq + 1).trim();
      return value === '' ? undefined : value;
    }
  }
  return undefined;
}

/** Milliseconds-since-epoch expiry of a JWT (not verified: it came from auth-service over the private network). */
export function jwtExpiry(token: string): number {
  const payload = token.split('.')[1];
  if (!payload) throw new Error('Malformed access token');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
    exp?: unknown;
  };
  if (typeof claims.exp !== 'number') throw new Error('Access token without exp');
  return claims.exp * 1000;
}

export function jwtClaims(token: string): Record<string, unknown> {
  const payload = token.split('.')[1];
  if (!payload) throw new Error('Malformed access token');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}
