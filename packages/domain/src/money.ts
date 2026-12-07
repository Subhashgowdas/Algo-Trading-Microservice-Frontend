/**
 * Money and prices inside the app are integers in paise (1 rupee = 100 paise), so sums and P&L
 * never drift the way binary floating point does (0.1 + 0.2 !== 0.3). Conversion from the
 * broker's decimal numbers happens once, at the edge.
 */
export type Paise = number & { readonly __brand: 'Paise' };

/** Converts a rupee amount from the broker (e.g. 2450.35) to paise, rounding half away from zero. */
export function toPaise(rupees: number): Paise {
  if (!Number.isFinite(rupees)) throw new RangeError(`Not a finite amount: ${rupees}`);
  const paise = Math.sign(rupees) * Math.round(Math.abs(rupees) * 100);
  if (!Number.isSafeInteger(paise)) throw new RangeError(`Amount out of range: ${rupees}`);
  return (paise === 0 ? 0 : paise) as Paise; // no -0
}

export function addPaise(...amounts: Paise[]): Paise {
  return amounts.reduce((sum, a) => sum + a, 0) as Paise;
}

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹1,23,456.78 (Indian digit grouping). */
export function formatInr(amount: Paise): string {
  return INR.format(amount / 100);
}

/** +₹1,234.50 / −₹1,234.50: P&L with an explicit sign (true minus sign, U+2212). */
export function formatSignedInr(amount: Paise): string {
  if (amount === 0) return INR.format(0);
  const text = INR.format(Math.abs(amount) / 100);
  return amount > 0 ? `+${text}` : `−${text}`;
}
