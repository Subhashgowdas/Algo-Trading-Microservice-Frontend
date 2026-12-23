import 'server-only';

import { cookies } from 'next/headers';

import { serverEnv } from '../env';
import { open, seal } from '../session/crypto';
import { encryptionKey } from '../session/store';

/**
 * State carried between the steps of sign-in, sign-up and password reset: one encrypted,
 * HttpOnly cookie, so the browser cannot read or change it and nothing is kept in Redis for
 * visitors who are not signed in. A new flow replaces the previous one.
 *
 * Challenge and reset tokens are bearer secrets for one step, valid for minutes; the cookie lives
 * as long as the longest step (a pending sign-up: 30 minutes).
 */
export type AuthFlow =
  | {
      kind: 'challenge';
      /** 2fa: enter a code; 2fa-setup: add the authenticator app first. */
      purpose: '2fa' | '2fa-setup';
      challengeToken: string;
      /** Epoch ms. */
      expiresAt: number;
      email: string;
      /** Where to go once signed in. */
      next: string;
      /** The "trust this browser" choice made on the sign-in page. */
      trustDevice: boolean;
      /** Sign-up shows the stepper on the 2FA setup page. */
      source: 'login' | 'signup';
    }
  | {
      /** Two-factor was just turned on: its backup codes, shown once, then dropped. */
      kind: 'backup-codes';
      codes: string[];
      next: string;
      source: 'login' | 'signup';
    }
  | { kind: 'signup'; email: string; resendAt: number; codeExpiresAt: number }
  | { kind: 'reset-code'; email: string; resendAt: number; codeExpiresAt: number }
  | { kind: 'reset-new'; email: string; resetToken: string; expiresAt: number };

const FLOW_TTL_SECONDS = 30 * 60;
/** auth-service keeps a trusted browser for 30 days (app.two-factor.trusted-device-ttl). */
const TRUST_TTL_SECONDS = 30 * 24 * 60 * 60;

function names() {
  const secure = serverEnv().cookieSecure;
  return {
    flow: secure ? '__Host-at_flow' : 'at_flow',
    trust: secure ? '__Host-at_trust' : 'at_trust',
  };
}

function options(maxAge: number) {
  return {
    httpOnly: true,
    secure: serverEnv().cookieSecure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

/** The flow of this browser if it is of the given kind; null when absent, expired or tampered. */
export async function readFlow<K extends AuthFlow['kind']>(
  kind: K,
): Promise<Extract<AuthFlow, { kind: K }> | null> {
  const name = names().flow;
  const sealed = (await cookies()).get(name)?.value;
  if (!sealed || sealed.length > 4096) return null;
  const json = open(sealed, encryptionKey(), name);
  if (!json) return null;
  try {
    const flow = JSON.parse(json) as AuthFlow;
    return flow.kind === kind ? (flow as Extract<AuthFlow, { kind: K }>) : null;
  } catch {
    return null;
  }
}

/** Server Actions and Route Handlers only (Server Components cannot set cookies). */
export async function writeFlow(flow: AuthFlow): Promise<void> {
  const name = names().flow;
  (await cookies()).set(name, seal(JSON.stringify(flow), encryptionKey(), name), {
    ...options(FLOW_TTL_SECONDS),
    priority: 'high',
  });
}

export async function clearFlow(): Promise<void> {
  (await cookies()).set(names().flow, '', options(0));
}

/** The trusted-browser token auth-service gave this browser, if any (opaque; checked upstream). */
export async function readTrustToken(): Promise<string | undefined> {
  const value = (await cookies()).get(names().trust)?.value;
  return value && /^[A-Za-z0-9_-]{20,100}$/.test(value) ? value : undefined;
}

export async function writeTrustToken(token: string, expiresAt?: string): Promise<void> {
  const until = expiresAt ? Date.parse(expiresAt) : NaN;
  const maxAge = Number.isFinite(until)
    ? Math.max(60, Math.min(TRUST_TTL_SECONDS, Math.floor((until - Date.now()) / 1000)))
    : TRUST_TTL_SECONDS;
  (await cookies()).set(names().trust, token, options(maxAge));
}

export async function clearTrustToken(): Promise<void> {
  (await cookies()).set(names().trust, '', options(0));
}
