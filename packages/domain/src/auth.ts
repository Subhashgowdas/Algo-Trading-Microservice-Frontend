import { z } from 'zod';

/**
 * Form schemas shared by the browser (instant feedback) and the server actions (the check that
 * counts). They mirror auth-service's own rules, so the backend never rejects what the form
 * accepted, except "not common or easy to guess", which only the server measures (zxcvbn).
 */

/** Same normalisation as auth-service (EmailAddresses.normalize): trimmed, lower case. */
export const emailSchema = z
  .string({ error: 'Enter your email' })
  .trim()
  .toLowerCase()
  .min(1, 'Enter your email')
  .max(254, 'That email is too long')
  .pipe(z.email('Enter a valid email address'));

// ---------------------------------------------------------------- passwords

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/** Length in characters (code points), as auth-service counts it: an emoji is one, not two. */
function length(value: string): number {
  let n = 0;
  for (const _ of value) n++;
  return n;
}

export interface PasswordRule {
  id: 'length' | 'case' | 'number' | 'symbol';
  /** The checklist label. */
  label: string;
  /** The sentence shown when this is the first unmet rule (auth-service PasswordPolicy wording). */
  message: string;
  /** Required by the server; the symbol only makes the password stronger. */
  required: boolean;
  test: (password: string) => boolean;
}

/** The checklist under a new-password field, in the order auth-service PasswordPolicy checks them. */
export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: 'length',
    label: `${PASSWORD_MIN_LENGTH}+ characters`,
    message: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    required: true,
    test: (p) => length(p) >= PASSWORD_MIN_LENGTH,
  },
  {
    id: 'case',
    label: 'Upper and lower case',
    message: 'Use both upper and lower case letters.',
    required: true,
    test: (p) => /\p{Lu}/u.test(p) && /\p{Ll}/u.test(p),
  },
  {
    id: 'number',
    label: 'A number',
    message: 'Add at least one number.',
    required: true,
    test: (p) => /\p{Nd}/u.test(p),
  },
  {
    id: 'symbol',
    label: 'A symbol',
    message: 'Add a symbol to make it stronger.',
    required: false,
    test: (p) => /[^\p{L}\p{Nd}]/u.test(p),
  },
];

/** The first required rule the password breaks, or undefined. */
export function firstUnmetPasswordRule(password: string): PasswordRule | undefined {
  return PASSWORD_RULES.find((rule) => rule.required && !rule.test(password));
}

export type PasswordStrength = 0 | 1 | 2 | 3 | 4;
export const PASSWORD_STRENGTH_LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'] as const;

/**
 * 0-4 for the 4-segment meter: one per rule met, a long passphrase (16+) counting as the symbol.
 * Under the minimum length it is at most 1. Only a guide: the server has the final word.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return 0;
  const met = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  const hasSymbol = PASSWORD_RULES.some((rule) => rule.id === 'symbol' && rule.test(password));
  const long = length(password) >= 16 && !hasSymbol ? 1 : 0;
  const score = Math.min(4, met + long);
  if (length(password) < PASSWORD_MIN_LENGTH) return Math.min(score, 1) as PasswordStrength;
  return score as PasswordStrength;
}

export const newPasswordSchema = z
  .string({ error: 'Choose a password' })
  .min(1, 'Choose a password')
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`)
  .superRefine((value, ctx) => {
    const unmet = firstUnmetPasswordRule(value);
    if (unmet) ctx.addIssue({ code: 'custom', message: unmet.message });
  });

// ---------------------------------------------------------------- codes

export const otpSchema = z
  .string({ error: 'Enter the 6-digit code' })
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

/** "abcde fghjk" and "ABCDE-FGHJK" are the same backup code (auth-service BackupCodes.normalize). */
export function normalizeBackupCode(value: string): string {
  return value.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

// ---------------------------------------------------------------- forms

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(1024),
  trustDevice: z.boolean().default(false),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const twoFactorSchema = z
  .object({
    method: z.enum(['TOTP', 'BACKUP_CODE']).default('TOTP'),
    code: z.string().trim().max(20),
    trustDevice: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    const valid =
      value.method === 'TOTP'
        ? /^\d{6}$/.test(value.code)
        : normalizeBackupCode(value.code).length === 10;
    if (!valid) {
      ctx.addIssue({
        code: 'custom',
        path: ['code'],
        message:
          value.method === 'TOTP'
            ? 'Enter the 6-digit code from your authenticator app'
            : 'Enter a backup code, like ABCDE-FGHJK',
      });
    }
  });
export type TwoFactorInput = z.infer<typeof twoFactorSchema>;

export const twoFactorSetupSchema = z.object({
  code: otpSchema,
  trustDevice: z.boolean().default(false),
});

export const signupSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  /** A code from GET /api/auth/register/roles; empty means the platform's default role. */
  role: z.string().max(50).optional(),
  acceptTerms: z.literal(true, {
    error: 'Accept the Terms, Privacy policy and Risk disclosure to continue',
  }),
  marketing: z.boolean().default(false),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const codeSchema = z.object({ code: otpSchema });
export type CodeInput = z.infer<typeof codeSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const newPasswordFormSchema = z
  .object({ password: newPasswordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    error: "The passwords don't match",
  });
export type NewPasswordInput = z.infer<typeof newPasswordFormSchema>;

// ---------------------------------------------------------------- other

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
