import { describe, expect, it } from 'vitest';

import {
  emailSchema,
  loginSchema,
  newPasswordSchema,
  registerCompleteSchema,
  resetPasswordSchema,
  safeReturnPath,
} from './auth';

describe('emailSchema', () => {
  it('normalises like auth-service: trimmed and lower case', () => {
    expect(emailSchema.parse('  Owner@Example.COM ')).toBe('owner@example.com');
  });

  it.each(['', 'not-an-email', 'a@', '@b.com'])('rejects %j', (value) => {
    expect(emailSchema.safeParse(value).success).toBe(false);
  });
});

describe('newPasswordSchema', () => {
  it('needs 8 characters, like the backend', () => {
    expect(newPasswordSchema.safeParse('1234567').success).toBe(false);
    expect(newPasswordSchema.safeParse('12345678').success).toBe(true);
  });

  it('rejects passwords bcrypt would silently cut', () => {
    expect(newPasswordSchema.safeParse('a'.repeat(72)).success).toBe(true);
    expect(newPasswordSchema.safeParse('a'.repeat(73)).success).toBe(false);
    expect(newPasswordSchema.safeParse('é'.repeat(37)).success).toBe(false); // 74 bytes
  });
});

describe('form schemas', () => {
  it('login keeps the password untouched', () => {
    expect(loginSchema.parse({ email: 'A@B.CO', password: ' spaced ' })).toEqual({
      email: 'a@b.co',
      password: ' spaced ',
    });
  });

  it('register needs matching passwords and a 6-digit code', () => {
    const base = {
      email: 'a@b.co',
      otp: '123456',
      password: 'long-password-1',
      confirmPassword: 'x',
    };
    const mismatch = registerCompleteSchema.safeParse(base);
    expect(mismatch.success).toBe(false);
    expect(mismatch.error?.issues[0]?.path).toEqual(['confirmPassword']);
    expect(
      registerCompleteSchema.safeParse({ ...base, confirmPassword: base.password }).success,
    ).toBe(true);
    expect(
      registerCompleteSchema.safeParse({ ...base, otp: '12a456', confirmPassword: base.password })
        .success,
    ).toBe(false);
  });

  it('reset needs matching passwords', () => {
    expect(
      resetPasswordSchema.safeParse({
        email: 'a@b.co',
        token: '654321',
        newPassword: 'long-password-1',
        confirmPassword: 'long-password-1',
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
