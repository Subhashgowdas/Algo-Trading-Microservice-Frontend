/**
 * Keeps number fields numeric while the trader types: whatever is typed or pasted, the field only
 * ever holds digits (and, for decimals, one point with at most the allowed places). Commas and
 * spaces from a pasted "1,500.50" are dropped; letters never get in.
 */

/** Digits only, at most {@link maxDigits} of them: for quantities, minutes, counts. */
export function digitsOnly(text: string, maxDigits = 12): string {
  return text.replace(/\D/g, '').slice(0, maxDigits);
}

/**
 * A non-negative decimal as it is being typed: digits, one point, at most {@link places} after it
 * ("12.", ".5" and "" are kept, so typing is never blocked half way).
 */
export function decimalOnly(text: string, places = 2, maxDigits = 12): string {
  const cleaned = text.replace(/[^\d.]/g, '');
  const point = cleaned.indexOf('.');
  if (point < 0) return cleaned.slice(0, maxDigits);
  const whole = cleaned.slice(0, point).slice(0, maxDigits);
  if (places <= 0) return whole;
  const fraction = cleaned
    .slice(point + 1)
    .replace(/\./g, '')
    .slice(0, places);
  return `${whole}.${fraction}`;
}
