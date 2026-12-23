import { describe, expect, it } from 'vitest';

import {
  emailSchema,
  firstUnmetPasswordRule,
  loginSchema,
  newPasswordFormSchema,
  newPasswordSchema,
  normalizeBackupCode,
  passwordStrength,
  safeReturnPath,
  signupSchema,
  twoFactorSchema,
} from './auth';

describe('emailSchema', () => {
  it('normalises like auth-service: trimmed and lower case', () => {
    expect(emailSchema.parse('  Owner@Example.COM ')).toBe('owner@example.com');
  });

  it.each(['', 'not-an-email', 'a@', '@b.com'])('rejects %j', (value) => {
    expect(emailSchema.safeParse(value).success).toBe(false);
  });
});

describe('password rules (auth-service PasswordPolicy)', () => {
  it.each([
    ['Short1a', 'Use at least 12 characters.'],
    ['alllowercase1234', 'Use both upper and lower case letters.'],
    ['NoNumbersAtAllHere', 'Add at least one number.'],
  ])('%j breaks: %s', (password, message) => {
    expect(firstUnmetPasswordRule(password)?.message).toBe(message);
    const result = newPasswordSchema.safeParse(password);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it('accepts a password meeting every required rule; the symbol is optional', () => {
    expect(newPasswordSchema.safeParse('PlanBeforeTrade9').success).toBe(true);
    expect(newPasswordSchema.safeParse('Plan-before-trade9').success).toBe(true);
  });

  it('counts characters, not bytes', () => {
    expect(firstUnmetPasswordRule('Éééééééééé1a')).toBeUndefined();
    expect(newPasswordSchema.safeParse(`Aa1${'x'.repeat(126)}`).success).toBe(false); // 129
  });

  it('the meter rises with each rule and stays low while too short', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('Ab1!')).toBe(1);
    expect(passwordStrength('abcdefghijkl')).toBe(1);
    expect(passwordStrength('Abcdefghijkl')).toBe(2);
    expect(passwordStrength('Abcdefghijk1')).toBe(3);
    expect(passwordStrength('Abcdefghij-1')).toBe(4);
    expect(passwordStrength('Abcdefghijklmnop1')).toBe(4); // a long passphrase counts as the symbol
  });
});

describe('form schemas', () => {
  it('login keeps the password untouched and trusts nothing by default', () => {
    expect(loginSchema.parse({ email: 'A@B.CO', password: ' spaced ' })).toEqual({
      email: 'a@b.co',
      password: ' spaced ',
      trustDevice: false,
    });
  });

  it('sign-up needs the terms accepted; product emails are optional and off', () => {
    const base = { email: 'a@b.co', password: 'Plan-before-trade9' };
    expect(signupSchema.safeParse(base).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
    expect(signupSchema.parse({ ...base, acceptTerms: true }).marketing).toBe(false);
  });

  it('two-factor takes 6 digits or a backup code however it is typed', () => {
    expect(twoFactorSchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(twoFactorSchema.safeParse({ code: '12345' }).success).toBe(false);
    expect(twoFactorSchema.safeParse({ method: 'BACKUP_CODE', code: 'abcde fghjk' }).success).toBe(
      true,
    );
    expect(twoFactorSchema.safeParse({ method: 'BACKUP_CODE', code: '123456' }).success).toBe(
      false,
    );
    expect(normalizeBackupCode('abcde-fghjk')).toBe('ABCDEFGHJK');
  });

  it('a new password must be typed twice the same', () => {
    const mismatch = newPasswordFormSchema.safeParse({
      password: 'Plan-before-trade9',
      confirmPassword: 'Plan-before-trade8',
    });
    expect(mismatch.success).toBe(false);
    expect(mismatch.error?.issues[0]?.path).toEqual(['confirmPassword']);
    expect(
      newPasswordFormSchema.safeParse({
        password: 'Plan-before-trade9',
        confirmPassword: 'Plan-before-trade9',
      }).success,
    ).toBe(true);
  });
});

describe('safeReturnPath', () => {
  it.each([
    ['/app/trade/RELIANCE?tab=depth', '/app/trade/RELIANCE?tab=depth'],
    ['//evil.example', '/app'],
    ['/\\evil.example', '/app'],
    ['https://evil.example', '/app'],
    ['javascript:alert(1)', '/app'],
    ['/app\nSet-Cookie: x', '/app'],
    [undefined, '/app'],
  ])('%j -> %j', (input, expected) => {
    expect(safeReturnPath(input)).toBe(expected);
  });
});
