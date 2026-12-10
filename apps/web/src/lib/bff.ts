import { ApiError, ProblemCode, toProblem } from '@algotrade/domain/problem';

/**
 * The browser's API client: every call goes to this app's BFF (/api/bff/...), same origin, with
 * the session cookie. No tokens, no CORS. Errors arrive as ApiError with the backend's code.
 */
const CSRF_HEADER = 'x-algotrade-request';

type Json = Record<string, unknown> | unknown[];

export async function bff<T>(
  path: string,
  init: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: Json;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const method = init.method ?? 'GET';
  let response: Response;
  try {
    response = await fetch(`/api/bff/${path.replace(/^\//, '')}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        ...(method !== 'GET' ? { [CSRF_HEADER]: '1' } : {}),
        ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(toProblem(0, null));
  }

  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = new ApiError(toProblem(response.status, body));
    if (error.code === ProblemCode.AuthenticationRequired) redirectToLogin();
    throw error;
  }
  return body as T;
}

/** Our own session is over (not a broker session): sign in again and come back. */
function redirectToLogin() {
  if (typeof window === 'undefined') return;
  const next = `${window.location.pathname}${window.location.search}`;
  // A full page load on purpose: it drops every cached query of the ended session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?next=${encodeURIComponent(next)}&expired=1`);
}

/** Reads are retried on network errors, timeouts and 5xx; never on 4xx. */
export function isRetryable(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.problem.detail;
  return 'Something went wrong. Please try again.';
}
