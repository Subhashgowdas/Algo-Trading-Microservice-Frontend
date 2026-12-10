import { describe, expect, it } from 'vitest';

import { addPaise, formatInr, formatSignedInr, toPaise } from './money';

describe('money in paise', () => {
  it('converts broker decimals without floating-point drift', () => {
    expect(toPaise(2450.35)).toBe(245035);
    expect(toPaise(0.1 + 0.2)).toBe(30);
    expect(toPaise(1.005)).toBe(100); // 1.005 is 1.00499999... in binary; the broker never sends half-paise
    expect(toPaise(-12.34)).toBe(-1234);
    expect(Object.is(toPaise(-0.001), 0)).toBe(true);
  });

  it('rejects non-finite amounts', () => {
    expect(() => toPaise(Number.NaN)).toThrow(RangeError);
    expect(() => toPaise(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it('adds exactly', () => {
    expect(addPaise(toPaise(0.1), toPaise(0.2))).toBe(30);
  });

  it('formats with Indian grouping and a real minus sign', () => {
    expect(formatInr(toPaise(123456.78))).toBe('₹1,23,456.78');
    expect(formatSignedInr(toPaise(1234.5))).toBe('+₹1,234.50');
    expect(formatSignedInr(toPaise(-1234.5))).toBe('−₹1,234.50');
    expect(formatSignedInr(toPaise(0))).toBe('₹0.00');
  });
});
