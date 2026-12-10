/**
 * NSE/BSE equity session state from the clock (IST). Exchange holidays are not known here, so a
 * holiday on a weekday shows as a normal day; the UI says "regular hours".
 */
export type MarketPhase = 'pre-open' | 'open' | 'closed';

export interface MarketStatus {
  phase: MarketPhase;
  /** What happens next, e.g. "Opens 09:15" or "Closes 15:30". */
  next: string;
}

const PRE_OPEN = 9 * 60; // 09:00
const OPEN = 9 * 60 + 15; // 09:15
const CLOSE = 15 * 60 + 30; // 15:30

const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function marketStatus(now: Date): MarketStatus {
  const p = Object.fromEntries(parts.formatToParts(now).map((x) => [x.type, x.value]));
  const weekday = p.weekday ?? 'Mon';
  const minutes = Number(p.hour) * 60 + Number(p.minute);
  const weekend = weekday === 'Sat' || weekday === 'Sun';

  if (!weekend && minutes >= OPEN && minutes < CLOSE)
    return { phase: 'open', next: 'Closes 15:30' };
  if (!weekend && minutes >= PRE_OPEN && minutes < OPEN)
    return { phase: 'pre-open', next: 'Opens 09:15' };
  if (!weekend && minutes < PRE_OPEN) return { phase: 'closed', next: 'Opens 09:15 today' };
  const nextDay =
    weekday === 'Fri' || weekday === 'Sat' ? 'Monday' : weekday === 'Sun' ? 'Monday' : 'tomorrow';
  return { phase: 'closed', next: `Opens 09:15 ${nextDay}` };
}

/** "Good morning" etc. for the IST time of day. */
export function greeting(now: Date): string {
  const hour = Number(parts.formatToParts(now).find((x) => x.type === 'hour')?.value ?? 12);
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}
