import 'server-only';

import { createAuthClient, type AuthClient } from '@algotrade/api-client';
import type { SignupRole } from '@algotrade/domain/auth';
import { ApiError, toProblem } from '@algotrade/domain/problem';

import { type ClientInfo, forwardHeaders } from '../client-info';
import { serverEnv } from '../env';
import { errorFrom, jwtClaims, jwtExpiry, setCookieValue, upstreamFetch } from './http';

/**
 * auth-service calls made by the BFF. Tokens never leave the server: the refresh token arrives in
 * auth-service's Set-Cookie and is kept in the encrypted web session.
 */
const REFRESH_COOKIE = 'refresh_token';

let client: AuthClient | undefined;
function auth(): AuthClient {
  client ??= createAuthClient({ baseUrl: serverEnv().authServiceUrl, fetch: upstreamFetch });
  return client;
}

export interface IssuedTokens {
  accessToken: string;
  accessExpiresAt: number;
  refreshToken: string;
  authSessionId: string;
  userId: number;
  email: string;
}

function tokensFrom(
  response: Response,
  body: { accessToken?: string; sessionId?: string } | undefined,
): IssuedTokens {
  const refreshToken = setCookieValue(response, REFRESH_COOKIE);
  if (!body?.accessToken || !body.sessionId || !refreshToken) {
    throw new ApiError(
      toProblem(502, { code: 'BAD_UPSTREAM', detail: 'Sign-in failed. Please try again.' }),
    );
  }
  const claims = jwtClaims(body.accessToken);
  return {
    accessToken: body.accessToken,
    accessExpiresAt: jwtExpiry(body.accessToken),
    refreshToken,
    authSessionId: body.sessionId,
    userId: Number(claims.sub),
    email: typeof claims.email === 'string' ? claims.email : '',
  };
}

export async function login(
  email: string,
  password: string,
  client: ClientInfo,
): Promise<IssuedTokens> {
  const { data, error, response } = await auth().POST('/api/auth/login', {
    body: { email, password },
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return tokensFrom(response, data);
}

/** Exchanges the refresh token; the old one stops working (rotation). */
export async function refresh(refreshToken: string, client: ClientInfo): Promise<IssuedTokens> {
  const { data, error, response } = await auth().POST('/api/auth/refresh', {
    headers: { ...forwardHeaders(client), cookie: `${REFRESH_COOKIE}=${refreshToken}` },
  });
  if (!response.ok) throw await errorFrom(response, error);
  return tokensFrom(response, data);
}

/** Ends this browser's auth-service session. Never throws: logout must always work locally. */
export async function logout(refreshToken: string): Promise<void> {
  try {
    await auth().POST('/api/auth/logout', {
      headers: { cookie: `${REFRESH_COOKIE}=${refreshToken}` },
    });
  } catch (error) {
    console.warn('auth-service logout failed; the web session is removed anyway', error);
  }
}

export async function logoutAll(accessToken: string): Promise<void> {
  const { error, response } = await auth().POST('/api/auth/logout-all', {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw await errorFrom(response, error);
}

/** Starts registration: emails a 6-digit code. Returns when the code expires and when a resend is allowed. */
export async function registerStart(email: string, client: ClientInfo) {
  const { data, error, response } = await auth().POST('/api/auth/register/initiate', {
    body: { email },
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  const body = (data ?? {}) as Record<string, unknown>;
  return {
    codeExpiresAt:
      typeof body.otpExpiryTimestamp === 'number' ? body.otpExpiryTimestamp : undefined,
    resendAfterSeconds:
      typeof body.resendCooldownSeconds === 'number' ? body.resendCooldownSeconds : undefined,
  };
}

/** Roles a new user may choose (never an admin role). Empty when auth-service cannot be reached. */
export async function signupRoles(): Promise<SignupRole[]> {
  try {
    const { data, response } = await auth().GET('/api/auth/register/roles');
    return response.ok && Array.isArray(data) ? (data as SignupRole[]) : [];
  } catch (error) {
    console.warn('Could not load sign-up roles; the default role will be used', error);
    return [];
  }
}

export async function registerComplete(
  input: { email: string; otp: string; password: string; role?: string },
  client: ClientInfo,
): Promise<void> {
  const { error, response } = await auth().POST('/api/auth/register/complete', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
}

export async function forgotPassword(email: string, client: ClientInfo): Promise<void> {
  const { error, response } = await auth().POST('/api/auth/forgot-password', {
    body: { email },
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
}

export async function resetPassword(
  input: { email: string; token: string; newPassword: string },
  client: ClientInfo,
): Promise<void> {
  const { error, response } = await auth().POST('/api/auth/reset-password', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
}
