'use server';

import { otpSchema } from '@algotrade/domain/auth';
import { ProblemCode } from '@algotrade/domain/problem';

import { type ActionResult, failed, ok } from '@/lib/action-result';
import { clearTrustToken } from '@/server/auth/flow';
import { qrDataUri } from '@/server/auth/qr';
import { withAccessToken } from '@/server/backend';
import * as auth from '@/server/upstream/auth';

/** Settings → Security: two-factor sign-in for the signed-in user. */

const MESSAGES = {
  [ProblemCode.InvalidCode]:
    "That code didn't work. Enter the current code from your authenticator app.",
  [ProblemCode.TooManyRequests]: 'Too many wrong codes. Wait 15 minutes, then try again.',
  [ProblemCode.TwoFactorRequired]: 'Two-factor sign-in is required for every account here.',
  [ProblemCode.AuthenticationRequired]: 'Your session has ended. Sign in again.',
};

function invalidCode(): ActionResult<never> {
  return {
    ok: false,
    error: 'Enter the 6-digit code from your authenticator app',
    code: 'VALIDATION_FAILED',
  };
}

export async function regenerateBackupCodesAction(
  code: string,
): Promise<ActionResult<{ backupCodes: string[] }>> {
  const parsed = otpSchema.safeParse(code);
  if (!parsed.success) return invalidCode();
  try {
    const backupCodes = await withAccessToken((token) =>
      auth.regenerateBackupCodes(token, parsed.data),
    );
    return ok({ backupCodes });
  } catch (error) {
    return failed(error, MESSAGES);
  }
}

export async function forgetTrustedBrowsersAction(): Promise<ActionResult> {
  try {
    await withAccessToken((token) => auth.forgetTrustedBrowsers(token));
    await clearTrustToken();
    return ok();
  } catch (error) {
    return failed(error, MESSAGES);
  }
}

export async function startTwoFactorEnrollmentAction(): Promise<
  ActionResult<{ qr: string; secret: string; account: string }>
> {
  try {
    const setup = await withAccessToken((token) => auth.startEnrollment(token));
    return ok({
      qr: await qrDataUri(setup.otpauthUri),
      secret: setup.secret,
      account: setup.account,
    });
  } catch (error) {
    return failed(error, {
      ...MESSAGES,
      TWO_FACTOR_ALREADY_ENABLED: 'Two-factor sign-in is already on. Reload the page.',
    });
  }
}

export async function confirmTwoFactorEnrollmentAction(
  code: string,
): Promise<ActionResult<{ backupCodes: string[] }>> {
  const parsed = otpSchema.safeParse(code);
  if (!parsed.success) return invalidCode();
  try {
    const backupCodes = await withAccessToken((token) =>
      auth.confirmEnrollment(token, parsed.data),
    );
    return ok({ backupCodes });
  } catch (error) {
    return failed(error, {
      ...MESSAGES,
      TWO_FACTOR_SETUP_EXPIRED: 'Setup took too long. Start again to get a new QR code.',
    });
  }
}

export async function disableTwoFactorAction(code: string): Promise<ActionResult> {
  const parsed = otpSchema.safeParse(code);
  if (!parsed.success) return invalidCode();
  try {
    await withAccessToken((token) => auth.disableTwoFactor(token, parsed.data));
    return ok();
  } catch (error) {
    return failed(error, MESSAGES);
  }
}
