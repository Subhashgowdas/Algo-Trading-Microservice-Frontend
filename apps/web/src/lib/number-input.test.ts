import { describe, expect, it } from 'vitest';

import { decimalOnly, digitsOnly } from './number-input';

describe('number inputs', () => {
  it('keeps only digits in whole-number fields', () => {
    expect(digitsOnly('12a3')).toBe('123');
    expect(digitsOnly('abc')).toBe('');
    expect(digitsOnly('-5')).toBe('5');
    expect(digitsOnly('2.5')).toBe('25');
    expect(digitsOnly('123456789', 4)).toBe('1234');
  });

  it('keeps a decimal with one point and two places', () => {
    expect(decimalOnly('1500.50')).toBe('1500.50');
    expect(decimalOnly('1,500.505')).toBe('1500.50');
    expect(decimalOnly('15a0x')).toBe('150');
    expect(decimalOnly('1.2.3')).toBe('1.23');
    expect(decimalOnly('-3')).toBe('3');
    expect(decimalOnly('e10')).toBe('10');
  });

  it('never blocks a number half typed', () => {
    expect(decimalOnly('12.')).toBe('12.');
    expect(decimalOnly('.5')).toBe('.5');
    expect(decimalOnly('')).toBe('');
  });

  it('can allow more or no places', () => {
    expect(decimalOnly('0.12345', 4)).toBe('0.1234');
    expect(decimalOnly('7.5', 0)).toBe('7');
  });
});
