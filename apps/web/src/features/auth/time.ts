/** Whole minutes from now until `epochMs`, at least 1 (for "It expires in 10 minutes"). */
export function minutesUntil(epochMs: number): number {
  return Math.max(1, Math.round((epochMs - Date.now()) / 60_000));
}

export function isPast(epochMs: number): boolean {
  return epochMs <= Date.now();
}
