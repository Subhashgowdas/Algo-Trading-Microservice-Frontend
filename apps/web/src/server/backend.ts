import 'server-only';

import { createBrokerClient, type BrokerClient } from '@algotrade/api-client';
import { ApiError, toProblem } from '@algotrade/domain/problem';

import { serverEnv } from './env';
import { accessToken, type CurrentSession, getSession, isTokenRejected } from './session/current';
import { upstreamFetch } from './upstream/http';

/** The signed-out case, mapped by callers to a redirect (pages) or a 401 (BFF routes). */
export class SessionRequiredError extends ApiError {
  constructor() {
    super(
      toProblem(401, {
        code: 'AUTHENTICATION_REQUIRED',
        detail: 'Your session has ended. Please sign in again.',
      }),
    );
    this.name = 'SessionRequiredError';
  }
}

/**
 * Runs an upstream call with the user's access token. A token the service rejects (e.g. after a
 * key rotation) gets one forced refresh and one retry.
 */
export async function withAccessToken<T>(
  call: (token: string) => Promise<T>,
  current?: CurrentSession | null,
): Promise<T> {
  const session = current ?? (await getSession());
  if (!session) throw new SessionRequiredError();
  const token = await accessToken(session);
  if (!token) throw new SessionRequiredError();
  try {
    return await call(token);
  } catch (error) {
    if (!isTokenRejected(error)) throw error;
    const renewed = await accessToken(session, true);
    if (!renewed) throw new SessionRequiredError();
    return call(renewed);
  }
}

let broker: BrokerClient | undefined;
export function brokerClient(): BrokerClient {
  broker ??= createBrokerClient({ baseUrl: serverEnv().brokerServiceUrl, fetch: upstreamFetch });
  return broker;
}

/** Throws the upstream problem for a failed openapi-fetch result, otherwise returns its data. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (!result.response.ok) {
    throw new ApiError(toProblem(result.response.status, result.error));
  }
  return result.data as T;
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
