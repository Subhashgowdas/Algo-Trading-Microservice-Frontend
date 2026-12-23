import { ApiError, toProblem, type ApiProblem } from '@algotrade/domain/problem';
import { type NextRequest, NextResponse } from 'next/server';

import { SessionRequiredError, withAccessToken } from '@/server/backend';
import { checkSameOrigin } from '@/server/bff/csrf';
import { resolveRoute } from '@/server/bff/routes';
import { serverEnv } from '@/server/env';
import { errorFrom, upstreamFetch } from '@/server/upstream/http';

/**
 * The browser's only way to the Spring services. It adds the user's access token on the server,
 * so no token ever reaches JavaScript, and it forwards only the allowlisted routes.
 */
const MAX_BODY_BYTES = 64 * 1024;
const FORWARDED_RESPONSE_HEADERS = ['content-type', 'x-request-id', 'retry-after'];

type Context = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, { params }: Context): Promise<Response> {
  const env = serverEnv();
  const method = request.method.toUpperCase();

  const csrf = checkSameOrigin(method, request.headers, env.appOrigin);
  if (!csrf.ok) {
    console.warn(`BFF refused ${method} ${request.nextUrl.pathname}: ${csrf.reason}`);
    return problem({ status: 403, code: 'CSRF_CHECK_FAILED', detail: 'Request refused.' });
  }

  const route = resolveRoute(method, (await params).path);
  if (route === null)
    return problem({ status: 404, code: 'NOT_FOUND', detail: 'No such endpoint.' });
  if (route === 'method') {
    return problem({ status: 405, code: 'METHOD_NOT_ALLOWED', detail: 'Method not allowed.' });
  }

  let body: string | undefined;
  if (method !== 'GET' && method !== 'DELETE') {
    body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) {
      return problem({ status: 413, code: 'PAYLOAD_TOO_LARGE', detail: 'Request too large.' });
    }
  }

  const base = {
    auth: env.authServiceUrl,
    broker: env.brokerServiceUrl,
    order: env.orderServiceUrl,
  }[route.upstream];
  const url = `${base}${route.path}${request.nextUrl.search}`;
  const requestId = request.headers.get('x-request-id');

  try {
    const upstream = await withAccessToken(async (token) => {
      const response = await upstreamFetch(url, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(requestId && /^[\w-]{1,64}$/.test(requestId) ? { 'x-request-id': requestId } : {}),
        },
        body,
      });
      // A rejected token is retried once after a refresh (see withAccessToken).
      if (response.status === 401) throw await errorFrom(response);
      return response;
    });

    const headers = new Headers({ 'cache-control': 'no-store' });
    for (const name of FORWARDED_RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    // Stream the body through; upstream Set-Cookie and other headers are dropped.
    return new Response(upstream.status === 204 ? null : upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch (error) {
    if (error instanceof SessionRequiredError) return problem(error.problem);
    if (error instanceof ApiError) return problem(error.problem);
    console.error(`BFF ${method} ${route.path} failed`, error);
    return problem(toProblem(500, { code: 'INTERNAL_ERROR', detail: 'Something went wrong.' }));
  }
}

function problem(
  p: Pick<ApiProblem, 'status' | 'code' | 'detail'> & Partial<ApiProblem>,
): Response {
  // A service that cannot be reached is status 0 (NETWORK_ERROR), which no HTTP response can carry.
  const status = p.status >= 200 && p.status <= 599 ? p.status : 503;
  return NextResponse.json(
    { ...p, status, title: p.code },
    {
      status,
      headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' },
    },
  );
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
