import 'server-only';

import { createAuthClient, type SessionView } from '@algotrade/api-client';

import { bearer, unwrap, withAccessToken } from '../backend';
import { serverEnv } from '../env';
import { upstreamFetch } from '../upstream/http';

export function getAuthSessions(): Promise<SessionView[]> {
  const client = createAuthClient({ baseUrl: serverEnv().authServiceUrl, fetch: upstreamFetch });
  return withAccessToken(async (token) =>
    unwrap(await client.GET('/api/auth/sessions', { headers: bearer(token) })),
  );
}
