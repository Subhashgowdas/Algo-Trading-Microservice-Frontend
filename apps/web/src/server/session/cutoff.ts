/**
 * The daily session cutoff: every web session ends at a fixed time of day (06:00 IST by default),
 * like broker API sessions, and like auth-service's refresh tokens (app.auth.daily-cutoff).
 *
 * The time is written with its UTC offset, e.g. "06:00+05:30", so no time-zone database is
 * needed (India has no daylight saving time). "off" disables the cutoff.
 */
export interface DailyCutoff {
  /** Minutes after local midnight. */
  minuteOfDay: number;
  /** The zone's offset from UTC, in minutes (IST: 330). */
  offsetMinutes: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** Parses "HH:MM+HH:MM" / "HH:MM-HH:MM"; null for "off" or an empty value; undefined if invalid. */
export function parseDailyCutoff(value: string): DailyCutoff | null | undefined {
  const text = value.trim();
  if (text === '' || text.toLowerCase() === 'off') return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)([+-])(\d{2}):([0-5]\d)$/.exec(text);
  if (!match) return undefined;
  const [, h, m, sign, oh, om] = match;
  const offset = Number(oh) * 60 + Number(om);
  if (offset > 14 * 60) return undefined;
  return {
    minuteOfDay: Number(h) * 60 + Number(m),
    offsetMinutes: sign === '-' ? -offset : offset,
  };
}

/** The first cutoff strictly after `startMs` (epoch ms). */
export function nextCutoff(startMs: number, cutoff: DailyCutoff): number {
  const offsetMs = cutoff.offsetMinutes * MINUTE_MS;
  const local = startMs + offsetMs;
  let candidate = Math.floor(local / DAY_MS) * DAY_MS + cutoff.minuteOfDay * MINUTE_MS;
  if (candidate <= local) candidate += DAY_MS;
  return candidate - offsetMs;
}
