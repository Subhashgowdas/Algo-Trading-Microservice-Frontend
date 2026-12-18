import { z } from 'zod';

/**
 * Form schemas shared by the browser (instant feedback) and the server actions (the check that
 * counts). They mirror auth-service's own rules, so the backend never rejects what the form
 * accepted, except for password strength, which only the server measures (zxcvbn score >= 3).
 */

/** Same normalisation as auth-service (EmailAddresses.normalize): trimmed, lower case. */
export const emailSchema = z
  .string({ error: 'Enter your email' })
  .trim()
  .toLowerCase()
  .min(1, 'Enter your email')
  .max(254, 'That email is too long')
  .pipe(z.email('Enter a valid email address'));

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt only reads the first 72 bytes; longer passwords would be silently cut. */
export const PASSWORD_MAX_BYTES = 72;

export const newPasswordSchema = z
  .string({ error: 'Choose a password' })
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .refine(
    (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES,
    `Use at most ${PASSWORD_MAX_BYTES} bytes (about ${PASSWORD_MAX_BYTES} letters)`,
  );

export const otpSchema = z
  .string({ error: 'Enter the 6-digit code' })
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code from the email');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(1024),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerStartSchema = z.object({ email: emailSchema });
export type RegisterStartInput = z.infer<typeof registerStartSchema>;

export const registerCompleteSchema = z
  .object({
    email: emailSchema,
    otp: otpSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
    /** A code from GET /api/auth/register/roles; empty means the platform's default role. */
    role: z.string().max(50).optional(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'The passwords do not match',
  });
export type RegisterCompleteInput = z.infer<typeof registerCompleteSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    token: otpSchema,
    newPassword: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'The passwords do not match',
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** A relative in-app path to return to after login; anything else falls back to the app home. */
export function safeReturnPath(value: unknown, fallback = '/app'): string {
  if (typeof value !== 'string') return fallback;
  // Only same-origin absolute paths: "/app/...", never "//evil.com" or "/\evil.com" or "https://..."
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (value.length > 512 || hasControlCharacter(value)) return fallback;
  return value;
}

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    if (value.charCodeAt(i) < 0x20) return true;
  }
  return false;
}

/** A role a new user may choose at sign-up (auth-service GET /api/auth/register/roles). */
export interface SignupRole {
  code: string;
  name: string;
  description: string | null;
}
