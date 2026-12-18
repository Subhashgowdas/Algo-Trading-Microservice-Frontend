'use server';

import {
  forgotPasswordSchema,
  loginSchema,
  registerCompleteSchema,
  registerStartSchema,
  resetPasswordSchema,
  safeReturnPath,
} from '@algotrade/domain/auth';
import { ProblemCode } from '@algotrade/domain/problem';
import { redirect } from 'next/navigation';

import { type ActionResult, failed, invalid, ok } from '@/lib/action-result';
import { clientInfo } from '@/server/client-info';
import { getSession, setSessionCookie } from '@/server/session/current';
import { createSession } from '@/server/session/store';
import * as auth from '@/server/upstream/auth';

/**
 * Sign-in flows. Each action validates again on the server (the browser check is only for speed),
 * calls auth-service, and on success creates the web session and sets its cookie.
 */

async function signIn(email: string, password: string): Promise<void> {
  const tokens = await auth.login(email, password, await clientInfo());
  const { id } = await createSession({
    userId: tokens.userId,
    email: tokens.email || email,
    authSessionId: tokens.authSessionId,
    accessToken: tokens.accessToken,
    accessExpiresAt: tokens.accessExpiresAt,
    refreshToken: tokens.refreshToken,
  });
  await setSessionCookie(id);
}

export async function loginAction(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    // Signing in again on a browser that already has a session replaces it.
    const existing = await getSession();
    if (existing) await auth.logout(existing.session.refreshToken);
    await signIn(parsed.data.email, parsed.data.password);
  } catch (error) {
    return failed(error, {
      [ProblemCode.InvalidCredentials]: 'Wrong email or password.',
      [ProblemCode.TooManyRequests]: 'Too many attempts. Wait a few minutes, then try again.',
    });
  }
  redirect(safeReturnPath(next) as '/app');
}

/** auth-service answers only after the mail server accepted the email; this is its failure. */
const EMAIL_NOT_SENT =
  "We couldn't send a code to this email. Check the address, then try again in a few minutes.";

export async function registerStartAction(
  input: unknown,
): Promise<ActionResult<{ email: string; resendAfterSeconds: number; validMinutes: number }>> {
  const parsed = registerStartSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    const result = await auth.registerStart(parsed.data.email, await clientInfo());
    const validMinutes = result.codeExpiresAt
      ? Math.max(1, Math.round((result.codeExpiresAt - Date.now()) / 60_000))
      : 5;
    return ok({
      email: parsed.data.email,
      resendAfterSeconds: result.resendAfterSeconds ?? 60,
      validMinutes,
    });
  } catch (error) {
    return failed(error, {
      [ProblemCode.EmailAlreadyRegistered]: 'This email already has an account. Sign in instead.',
      [ProblemCode.EmailUnavailable]: EMAIL_NOT_SENT,
    });
  }
}

export async function registerCompleteAction(input: unknown): Promise<ActionResult> {
  const parsed = registerCompleteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { email, otp, password, role } = parsed.data;
  try {
    await auth.registerComplete(
      { email, otp, password, role: role || undefined },
      await clientInfo(),
    );
    await signIn(email, password);
  } catch (error) {
    return failed(error, {
      [ProblemCode.InvalidCode]:
        'That code is wrong or has expired. Check the email or ask for a new code.',
      [ProblemCode.WeakPassword]:
        'Choose a stronger password: longer, and not a common word or pattern.',
      ROLE_NOT_OFFERED: 'That account type is no longer offered. Reload the page and choose again.',
    });
  }
  redirect('/app');
}

export async function forgotPasswordAction(
  input: unknown,
): Promise<ActionResult<{ email: string }>> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await auth.forgotPassword(parsed.data.email, await clientInfo());
  } catch (error) {
    return failed(error, {
      [ProblemCode.EmailNotRegistered]: 'No account uses this email.',
      [ProblemCode.EmailUnavailable]: EMAIL_NOT_SENT,
    });
  }
  return ok({ email: parsed.data.email });
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { email, token, newPassword } = parsed.data;
  try {
    await auth.resetPassword({ email, token, newPassword }, await clientInfo());
  } catch (error) {
    return failed(error, {
      [ProblemCode.InvalidCode]: 'That code is wrong or has expired. Ask for a new code.',
      [ProblemCode.WeakPassword]:
        'Choose a stronger password: longer, and not a common word or pattern.',
    });
  }
  redirect('/login?reset=1');
}
