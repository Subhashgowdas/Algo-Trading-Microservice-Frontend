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

/** A trusted-browser token: sign-in skips the code on this browser until it expires. */
export interface TrustGrant {
  token: string;
  expiresAt: string | undefined;
}

/** What sign-in (or a finished sign-up) leads to. */
export type SignInOutcome =
  | { next: 'app'; tokens: IssuedTokens; trust: TrustGrant | undefined }
  | { next: '2fa' | '2fa-setup'; challengeToken: string; expiresAt: number };

interface LoginBody {
  next?: string;
  accessToken?: string;
  sessionId?: string;
  challengeToken?: string;
  challengeExpiresAt?: string;
  trustToken?: string;
  trustExpiresAt?: string;
  backupCodes?: string[];
}

function badUpstream(): ApiError {
  return new ApiError(
    toProblem(502, { code: 'BAD_UPSTREAM', detail: 'Sign-in failed. Please try again.' }),
  );
}

function tokensFrom(
  response: Response,
  body: { accessToken?: string; sessionId?: string } | undefined,
): IssuedTokens {
  const refreshToken = setCookieValue(response, REFRESH_COOKIE);
  if (!body?.accessToken || !body.sessionId || !refreshToken) throw badUpstream();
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

function trustFrom(body: LoginBody | undefined): TrustGrant | undefined {
  return body?.trustToken ? { token: body.trustToken, expiresAt: body.trustExpiresAt } : undefined;
}

function outcomeFrom(response: Response, body: LoginBody | undefined): SignInOutcome {
  const next = body?.next ?? 'app';
  if (next === '2fa' || next === '2fa-setup') {
    if (!body?.challengeToken) throw badUpstream();
    const expiresAt = body.challengeExpiresAt ? Date.parse(body.challengeExpiresAt) : NaN;
    return {
      next,
      challengeToken: body.challengeToken,
      expiresAt: Number.isFinite(expiresAt) ? expiresAt : Date.now() + 10 * 60_000,
    };
  }
  return { next: 'app', tokens: tokensFrom(response, body), trust: trustFrom(body) };
}

// ---------------------------------------------------------------- sign-in

export async function login(
  input: { email: string; password: string; trustToken: string | undefined },
  client: ClientInfo,
): Promise<SignInOutcome> {
  const { data, error, response } = await auth().POST('/api/auth/login', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return outcomeFrom(response, data);
}

export interface SignedIn {
  tokens: IssuedTokens;
  trust: TrustGrant | undefined;
}

/** The second step: a code from the authenticator app, or a backup code. */
export async function verifyTwoFactor(
  input: {
    challengeToken: string;
    code: string;
    method: 'TOTP' | 'BACKUP_CODE';
    trustDevice: boolean;
  },
  client: ClientInfo,
): Promise<SignedIn> {
  const { data, error, response } = await auth().POST('/api/auth/login/2fa/verify', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return { tokens: tokensFrom(response, data), trust: trustFrom(data) };
}

export interface TwoFactorSetup {
  /** Base32, for typing into the app by hand. */
  secret: string;
  /** otpauth:// URI, shown as a QR code. */
  otpauthUri: string;
  account: string;
}

function setupFrom(body: { secret?: string; otpauthUri?: string; account?: string } | undefined) {
  if (!body?.secret || !body.otpauthUri) throw badUpstream();
  return { secret: body.secret, otpauthUri: body.otpauthUri, account: body.account ?? '' };
}

/** The secret to add to the authenticator app. The same one for the whole challenge. */
export async function twoFactorSetup(
  challengeToken: string,
  client: ClientInfo,
): Promise<TwoFactorSetup> {
  const { data, error, response } = await auth().POST('/api/auth/login/2fa/setup', {
    body: { challengeToken },
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return setupFrom(data);
}

/** The first code from the new app: two-factor is on and the user is signed in. */
export async function confirmTwoFactorSetup(
  input: { challengeToken: string; code: string; trustDevice: boolean },
  client: ClientInfo,
): Promise<SignedIn & { backupCodes: string[] }> {
  const { data, error, response } = await auth().POST('/api/auth/login/2fa/setup/confirm', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return {
    tokens: tokensFrom(response, data),
    trust: trustFrom(data),
    backupCodes: data?.backupCodes ?? [],
  };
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

// ---------------------------------------------------------------- codes by email

export interface CodeSent {
  /** Epoch ms. */
  codeExpiresAt: number;
  /** Epoch ms: a new code may be asked for from then on. */
  resendAt: number;
}

function codeSentFrom(
  body: { otpExpiryTimestamp?: number; resendCooldownSeconds?: number } | undefined,
): CodeSent {
  const now = Date.now();
  return {
    codeExpiresAt: body?.otpExpiryTimestamp ?? now + 10 * 60_000,
    resendAt: now + (body?.resendCooldownSeconds ?? 60) * 1000,
  };
}

// ---------------------------------------------------------------- sign-up

const ROLES_CACHE_MS = 5 * 60_000;
let rolesCache: { roles: SignupRole[]; until: number } | null = null;

/** Roles a new user may choose (never an admin role). Empty when auth-service cannot be reached. */
export async function signupRoles(): Promise<SignupRole[]> {
  // The list rarely changes: kept for 5 minutes, so opening sign-up does not wait on auth-service.
  if (rolesCache && rolesCache.until > Date.now()) return rolesCache.roles;
  try {
    const { data, response } = await auth().GET('/api/auth/register/roles');
    const roles = response.ok && Array.isArray(data) ? (data as SignupRole[]) : [];
    if (roles.length > 0) rolesCache = { roles, until: Date.now() + ROLES_CACHE_MS };
    return roles;
  } catch (error) {
    console.warn('Could not load sign-up roles; the default role will be used', error);
    return [];
  }
}

/**
 * Starts sign-up: auth-service keeps the details for 30 minutes and emails a code. An email that
 * already has an account gets a notice instead, with the same answer here.
 */
export async function registerStart(
  input: {
    email: string;
    password: string;
    role: string | undefined;
    acceptTerms: true;
    marketingOptIn: boolean;
  },
  client: ClientInfo,
): Promise<CodeSent> {
  const { data, error, response } = await auth().POST('/api/auth/register/initiate', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return codeSentFrom(data);
}

export async function registerResend(email: string, client: ClientInfo): Promise<CodeSent> {
  const { data, error, response } = await auth().POST('/api/auth/register/resend', {
    body: { email },
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return codeSentFrom(data);
}

/** The emailed code creates the account; what follows is usually the two-factor setup. */
export async function registerComplete(
  input: { email: string; otp: string },
  client: ClientInfo,
): Promise<SignInOutcome> {
  const { data, error, response } = await auth().POST('/api/auth/register/complete', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return outcomeFrom(response, data);
}

// ---------------------------------------------------------------- password reset

/** Always the same answer, whether or not the email has an account. */
export async function forgotPassword(email: string, client: ClientInfo): Promise<CodeSent> {
  const { data, error, response } = await auth().POST('/api/auth/forgot-password', {
    body: { email },
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return codeSentFrom(data);
}

/** The emailed code, exchanged for a short-lived reset token. */
export async function verifyResetCode(
  input: { email: string; code: string },
  client: ClientInfo,
): Promise<{ resetToken: string; expiresAt: number }> {
  const { data, error, response } = await auth().POST('/api/auth/reset-password/verify-code', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
  if (!data?.resetToken) throw badUpstream();
  const expiresAt = data.expiresAt ? Date.parse(data.expiresAt) : NaN;
  return {
    resetToken: data.resetToken,
    expiresAt: Number.isFinite(expiresAt) ? expiresAt : Date.now() + 15 * 60_000,
  };
}

/** Sets the new password; auth-service signs the account out everywhere. */
export async function resetPassword(
  input: { resetToken: string; newPassword: string },
  client: ClientInfo,
): Promise<void> {
  const { error, response } = await auth().POST('/api/auth/reset-password', {
    body: input,
    headers: forwardHeaders(client),
  });
  if (!response.ok) throw await errorFrom(response, error);
}

// ---------------------------------------------------------------- two-factor settings

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

export interface TwoFactorStatus {
  enabled: boolean;
  required: boolean;
  enabledAt: string | undefined;
  backupCodesLeft: number;
  trustedBrowsers: number;
}

export async function twoFactorStatus(accessToken: string): Promise<TwoFactorStatus> {
  const { data, error, response } = await auth().GET('/api/auth/2fa', {
    headers: bearer(accessToken),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return {
    enabled: data?.enabled === true,
    required: data?.required === true,
    enabledAt: data?.enabledAt,
    backupCodesLeft: data?.backupCodesLeft ?? 0,
    trustedBrowsers: data?.trustedBrowsers ?? 0,
  };
}

/** Turning two-factor on from Settings (when it is optional): the secret to scan. */
export async function startEnrollment(accessToken: string): Promise<TwoFactorSetup> {
  const { data, error, response } = await auth().POST('/api/auth/2fa/enroll', {
    headers: bearer(accessToken),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return setupFrom(data);
}

export async function confirmEnrollment(accessToken: string, code: string): Promise<string[]> {
  const { data, error, response } = await auth().POST('/api/auth/2fa/enroll/confirm', {
    body: { code },
    headers: bearer(accessToken),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return data?.backupCodes ?? [];
}

/** New backup codes; the old ones stop working. Needs a current code from the app. */
export async function regenerateBackupCodes(accessToken: string, code: string): Promise<string[]> {
  const { data, error, response } = await auth().POST('/api/auth/2fa/backup-codes', {
    body: { code },
    headers: bearer(accessToken),
  });
  if (!response.ok) throw await errorFrom(response, error);
  return data?.backupCodes ?? [];
}

export async function disableTwoFactor(accessToken: string, code: string): Promise<void> {
  const { error, response } = await auth().POST('/api/auth/2fa/disable', {
    body: { code },
    headers: bearer(accessToken),
  });
  if (!response.ok) throw await errorFrom(response, error);
}

/** Every trusted browser asks for a code again at its next sign-in. */
export async function forgetTrustedBrowsers(accessToken: string): Promise<void> {
  const { error, response } = await auth().DELETE('/api/auth/2fa/trusted-browsers', {
    headers: bearer(accessToken),
  });
  if (!response.ok) throw await errorFrom(response, error);
}
