import type { BrokerAccountView, SessionState } from '@algotrade/api-client';

/**
 * Broker session rules shared by the header pill, the cards, the reminders and the daily prompt.
 * The server sends each account's state; these functions keep it right as the clock moves on
 * (a page left open past 06:00 must show "expired" without a reload).
 */

/** Warn this many minutes before a session ends (only while the market is open). */
export const WARNING_MINUTES = [10, 5] as const;
/** Matches the server's clock-skew margin: this close to the end counts as ended. */
const SKEW_MS = 30_000;
const EXPIRING_MS = WARNING_MINUTES[0] * 60_000;

export function expiresAtMs(account: BrokerAccountView): number | null {
  if (!account.sessionExpiresAt) return null;
  const ms = Date.parse(account.sessionExpiresAt);
  return Number.isNaN(ms) ? null : ms;
}

/** The account's state now. */
export function currentState(account: BrokerAccountView, now: number): SessionState {
  const base: SessionState = account.sessionState ?? (account.connected ? 'LIVE' : 'NOT_CONNECTED');
  if (base !== 'LIVE' && base !== 'EXPIRING_SOON') return base;
  const expires = expiresAtMs(account);
  if (expires === null) return base;
  if (expires - now <= SKEW_MS) return 'EXPIRED';
  return expires - now <= EXPIRING_MS ? 'EXPIRING_SOON' : 'LIVE';
}

export function isLive(state: SessionState): boolean {
  return state === 'LIVE' || state === 'EXPIRING_SOON';
}

/** Whole minutes left, rounded up (a session ending in 4m10s has "5 minutes" left). */
export function minutesLeft(account: BrokerAccountView, now: number): number | null {
  const expires = expiresAtMs(account);
  return expires === null ? null : Math.max(0, Math.ceil((expires - now) / 60_000));
}

/** The overall picture across the user's brokers, for the header pill. */
export function overallState(accounts: BrokerAccountView[], now: number): SessionState | 'NONE' {
  if (accounts.length === 0) return 'NONE';
  const states = accounts.map((a) => currentState(a, now));
  // The most urgent live state first: one session about to end matters more than another that is fine.
  const order: SessionState[] = ['EXPIRING_SOON', 'LIVE', 'EXPIRED'];
  return order.find((s) => states.includes(s)) ?? 'NOT_CONNECTED';
}

export type PromptKind = 'welcome' | 'finish-setup' | 'reconnect';

/**
 * Which connection prompt fits:
 * - welcome: no broker added yet (a new user);
 * - finish-setup: broker added but never logged in;
 * - reconnect: logged in before, today's session not started (the daily case).
 * Null when a session is live.
 */
export function connectionPrompt(accounts: BrokerAccountView[], now: number): PromptKind | null {
  if (accounts.length === 0) return 'welcome';
  const states = accounts.map((a) => currentState(a, now));
  if (states.some(isLive)) return null;
  return states.includes('EXPIRED') ? 'reconnect' : 'finish-setup';
}

const istDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in India, yyyy-mm-dd: the prompt shows at most once per such day. */
export function istDate(now: number): string {
  return istDateFormat.format(new Date(now));
}

const istHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  hourCycle: 'h23',
});

/**
 * Zerodha resets sessions every morning and may also drop tokens made before about 07:00 IST, so
 * a login that early can need repeating. True when that warning applies.
 */
export function earlyKiteLogin(brokerCode: string | undefined, now: number): boolean {
  return brokerCode === 'ZERODHA' && Number(istHour.format(new Date(now))) < 7;
}

/** A warning that is due for this account now, if any (the largest lead time passed). */
export function dueWarning(account: BrokerAccountView, now: number): number | null {
  const state = currentState(account, now);
  if (state !== 'EXPIRING_SOON') return null;
  const left = minutesLeft(account, now);
  if (left === null) return null;
  const due = WARNING_MINUTES.filter((m) => left <= m);
  return due.length ? Math.min(...due) : null;
}
