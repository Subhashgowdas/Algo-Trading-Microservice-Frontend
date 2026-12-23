'use server';

import {
  codeSchema,
  forgotPasswordSchema,
  loginSchema,
  newPasswordFormSchema,
  safeReturnPath,
  signupSchema,
  twoFactorSchema,
  twoFactorSetupSchema,
} from '@algotrade/domain/auth';
import { ProblemCode } from '@algotrade/domain/problem';
import { redirect } from 'next/navigation';

import { FLOW_EXPIRED } from '@/features/auth/flow-expired';
import { type ActionResult, failed, invalid, ok } from '@/lib/action-result';
import {
  clearFlow,
  clearTrustToken,
  readFlow,
  readTrustToken,
  writeFlow,
} from '@/server/auth/flow';
import { startWebSession } from '@/server/auth/web-session';
import { clientInfo } from '@/server/client-info';
import { clearSessionCookie, getSession } from '@/server/session/current';
import { destroySession } from '@/server/session/store';
import * as auth from '@/server/upstream/auth';

/**
 * Sign-in, sign-up and password reset. Each action validates again on the server (the browser
 * check is only for speed) and calls auth-service. The state between steps travels in the
 * encrypted flow cookie (server/auth/flow.ts); the web session is created only once auth-service
 * has signed the user in.
 */

function flowExpired(message: string): ActionResult<never> {
  return { ok: false, error: message, code: FLOW_EXPIRED };
}

const EMAIL_NOT_SENT =
  "We couldn't send the email just now. Check the address, then try again in a few minutes.";
const WRONG_CODE = "That code didn't work. Check it and try again, or ask for a new one.";

// ---------------------------------------------------------------- sign in

/** Where a challenge leads: the code page, or the authenticator setup page. */
function challengePath(purpose: '2fa' | '2fa-setup'): '/login/2fa' | '/signup/2fa-setup' {
  return purpose === '2fa' ? '/login/2fa' : '/signup/2fa-setup';
}

export async function loginAction(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { email, password, trustDevice } = parsed.data;
  const returnTo = safeReturnPath(next);
  let path: string;
  try {
    const outcome = await auth.login(
      { email, password, trustToken: await readTrustToken() },
      await clientInfo(),
    );
    if (outcome.next === 'app') {
      await startWebSession(outcome, email);
      await clearFlow();
      path = returnTo;
    } else {
      await writeFlow({
        kind: 'challenge',
        purpose: outcome.next,
        challengeToken: outcome.challengeToken,
        expiresAt: outcome.expiresAt,
        email,
        next: returnTo,
        trustDevice,
        source: 'login',
      });
      path = challengePath(outcome.next);
    }
  } catch (error) {
    return failed(error, {
      [ProblemCode.InvalidCredentials]: 'Incorrect email or password',
      [ProblemCode.AccountLocked]: 'Account locked after too many failed sign-ins',
      [ProblemCode.TooManyRequests]:
        'Too many sign-in attempts from this network. Wait a few minutes, then try again.',
    });
  }
  redirect(path as '/app');
}

const SIGN_IN_EXPIRED = 'This sign-in has expired. Sign in again to get a new code.';

export async function verifyTwoFactorAction(input: unknown): Promise<ActionResult> {
  const parsed = twoFactorSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const flow = await readFlow('challenge');
  if (!flow || flow.purpose !== '2fa') return flowExpired(SIGN_IN_EXPIRED);
  try {
    const signedIn = await auth.verifyTwoFactor(
      { challengeToken: flow.challengeToken, ...parsed.data },
      await clientInfo(),
    );
    await startWebSession(signedIn, flow.email);
    await clearFlow();
  } catch (error) {
    // The flow cookie stays (a cookie change would re-render the page away from this message);
    // a dead challenge is answered by auth-service, and the next sign-in replaces the flow.
    return failed(error, {
      [ProblemCode.InvalidCode]:
        parsed.data.method === 'TOTP'
          ? "That code didn't work. Check your authenticator app and try again."
          : "That backup code didn't work. Each code works only once.",
      [ProblemCode.ChallengeExpired]: SIGN_IN_EXPIRED,
      [ProblemCode.TooManyRequests]:
        'Too many wrong codes. For your security, wait 15 minutes, then sign in again.',
    });
  }
  redirect(flow.next as '/app');
}

/**
 * The first code from the new app: two-factor is on and the user is signed in. The backup codes
 * go to their own page through the flow cookie (setting the session cookie re-renders the setup
 * page, so they cannot be shown there).
 */
export async function confirmTwoFactorSetupAction(input: unknown): Promise<ActionResult> {
  const parsed = twoFactorSetupSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const flow = await readFlow('challenge');
  if (!flow || flow.purpose !== '2fa-setup') return flowExpired(SIGN_IN_EXPIRED);
  try {
    const done = await auth.confirmTwoFactorSetup(
      { challengeToken: flow.challengeToken, ...parsed.data },
      await clientInfo(),
    );
    await startWebSession(done, flow.email);
    await writeFlow({
      kind: 'backup-codes',
      codes: done.backupCodes,
      next: flow.next,
      source: flow.source,
    });
  } catch (error) {
    return failed(error, {
      [ProblemCode.InvalidCode]:
        "That code didn't match. Check the app shows AlgoTrade and that your phone's clock is set automatically.",
      [ProblemCode.ChallengeExpired]: 'This setup has expired. Sign in again to continue.',
      [ProblemCode.TooManyRequests]:
        'Too many wrong codes. For your security, wait 15 minutes, then sign in again.',
    });
  }
  redirect('/signup/2fa-setup/codes');
}

/** "I've saved them": the backup codes are dropped from the flow cookie and the app opens. */
export async function finishTwoFactorSetupAction(): Promise<never> {
  const flow = await readFlow('backup-codes');
  await clearFlow();
  redirect((flow?.next ?? '/app') as '/app');
}

// ---------------------------------------------------------------- sign up

export async function signupAction(input: unknown): Promise<ActionResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { email, password, role, marketing } = parsed.data;
  try {
    const sent = await auth.registerStart(
      { email, password, role: role || undefined, acceptTerms: true, marketingOptIn: marketing },
      await clientInfo(),
    );
    await writeFlow({ kind: 'signup', email, ...sent });
  } catch (error) {
    const result = failed(error, {
      [ProblemCode.EmailUnavailable]: EMAIL_NOT_SENT,
      [ProblemCode.TooManyRequests]:
        'Too many codes asked for this email. Wait a few minutes, then try again.',
      ROLE_NOT_OFFERED: 'That account type is no longer offered. Reload the page and choose again.',
    });
    // The server's password rule (e.g. "too common") goes under the field, like the browser's.
    if (!result.ok && result.code === ProblemCode.WeakPassword) {
      return { ...result, fieldErrors: { password: result.error } };
    }
    return result;
  }
  redirect('/signup/verify');
}

const SIGNUP_EXPIRED = 'This sign-up has expired. Start again; it only takes a minute.';

export async function resendSignupCodeAction(): Promise<ActionResult<{ resendAt: number }>> {
  const flow = await readFlow('signup');
  if (!flow) return flowExpired(SIGNUP_EXPIRED);
  try {
    const sent = await auth.registerResend(flow.email, await clientInfo());
    await writeFlow({ ...flow, ...sent });
    return ok({ resendAt: sent.resendAt });
  } catch (error) {
    return failed(error, {
      [ProblemCode.RegistrationExpired]: SIGNUP_EXPIRED,
      [ProblemCode.EmailUnavailable]: EMAIL_NOT_SENT,
      [ProblemCode.TooManyRequests]:
        'Too many codes asked for. Wait a few minutes, then try again.',
    });
  }
}

export async function verifySignupAction(input: unknown): Promise<ActionResult> {
  const parsed = codeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const flow = await readFlow('signup');
  if (!flow) return flowExpired(SIGNUP_EXPIRED);
  let path: string;
  try {
    const outcome = await auth.registerComplete(
      { email: flow.email, otp: parsed.data.code },
      await clientInfo(),
    );
    if (outcome.next === 'app') {
      await startWebSession(outcome, flow.email);
      await clearFlow();
      path = '/app';
    } else {
      await writeFlow({
        kind: 'challenge',
        purpose: outcome.next,
        challengeToken: outcome.challengeToken,
        expiresAt: outcome.expiresAt,
        email: flow.email,
        next: '/app',
        trustDevice: false,
        source: 'signup',
      });
      path = challengePath(outcome.next);
    }
  } catch (error) {
    return failed(error, {
      [ProblemCode.InvalidCode]: WRONG_CODE,
      [ProblemCode.RegistrationExpired]: SIGNUP_EXPIRED,
      [ProblemCode.TooManyRequests]:
        'Too many wrong codes. This code is cancelled for 15 minutes; then ask for a new one.',
    });
  }
  redirect(path as '/app');
}

// ---------------------------------------------------------------- password reset

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { email } = parsed.data;
  try {
    const sent = await auth.forgotPassword(email, await clientInfo());
    await writeFlow({ kind: 'reset-code', email, ...sent });
  } catch (error) {
    return failed(error, {
      [ProblemCode.EmailUnavailable]: EMAIL_NOT_SENT,
      [ProblemCode.TooManyRequests]:
        'Too many reset codes asked for. Wait a few minutes, then try again.',
    });
  }
  redirect('/reset-password/code');
}

const RESET_EXPIRED = 'This reset has expired. Ask for a new code.';

export async function resendResetCodeAction(): Promise<ActionResult<{ resendAt: number }>> {
  const flow = await readFlow('reset-code');
  if (!flow) return flowExpired(RESET_EXPIRED);
  try {
    const sent = await auth.forgotPassword(flow.email, await clientInfo());
    await writeFlow({ ...flow, ...sent });
    return ok({ resendAt: sent.resendAt });
  } catch (error) {
    return failed(error, {
      [ProblemCode.EmailUnavailable]: EMAIL_NOT_SENT,
      [ProblemCode.TooManyRequests]:
        'Too many codes asked for. Wait a few minutes, then try again.',
    });
  }
}

export async function verifyResetCodeAction(input: unknown): Promise<ActionResult> {
  const parsed = codeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const flow = await readFlow('reset-code');
  if (!flow) return flowExpired(RESET_EXPIRED);
  try {
    const verified = await auth.verifyResetCode(
      { email: flow.email, code: parsed.data.code },
      await clientInfo(),
    );
    await writeFlow({ kind: 'reset-new', email: flow.email, ...verified });
  } catch (error) {
    return failed(error, {
      [ProblemCode.InvalidCode]: WRONG_CODE,
      [ProblemCode.TooManyRequests]:
        'Too many wrong codes. This reset is cancelled for 15 minutes; then ask for a new code.',
    });
  }
  redirect('/reset-password/new');
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = newPasswordFormSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const flow = await readFlow('reset-new');
  if (!flow) return flowExpired(RESET_EXPIRED);
  try {
    await auth.resetPassword(
      { resetToken: flow.resetToken, newPassword: parsed.data.password },
      await clientInfo(),
    );
  } catch (error) {
    const result = failed(error, {
      [ProblemCode.PasswordReused]:
        "You've used this password before. Choose one you haven't used on AlgoTrade.",
      [ProblemCode.ResetExpired]: RESET_EXPIRED,
    });
    if (
      !result.ok &&
      (result.code === ProblemCode.WeakPassword || result.code === ProblemCode.PasswordReused)
    ) {
      return { ...result, fieldErrors: { password: result.error } };
    }
    if (!result.ok && result.code === ProblemCode.ResetExpired) {
      return { ...result, code: FLOW_EXPIRED };
    }
    return result;
  }
  // auth-service has ended every session and forgotten every trusted browser; so does this one.
  await clearFlow();
  await clearTrustToken();
  const current = await getSession();
  if (current) {
    await destroySession(current.id, current.session.userId);
    await clearSessionCookie();
  }
  redirect('/reset-password/done');
}
