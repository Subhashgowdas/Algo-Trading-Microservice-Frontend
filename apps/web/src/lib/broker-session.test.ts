import type { BrokerAccountView } from '@algotrade/api-client';
import { describe, expect, it } from 'vitest';

import {
  connectionPrompt,
  currentState,
  dueWarning,
  earlyKiteLogin,
  istDate,
  minutesLeft,
  overallState,
} from './broker-session';

/** An IST wall-clock time in epoch ms. */
const ist = (iso: string) => new Date(`${iso}+05:30`).getTime();

const live = (expires: string): BrokerAccountView => ({
  brokerCode: 'ZERODHA',
  connected: true,
  sessionState: 'LIVE',
  sessionExpiresAt: new Date(`${expires}+05:30`).toISOString(),
});
const expired: BrokerAccountView = {
  brokerCode: 'ZERODHA',
  connected: false,
  sessionState: 'EXPIRED',
  sessionExpiresAt: new Date('2026-12-10T06:00+05:30').toISOString(),
};
const neverConnected: BrokerAccountView = {
  brokerCode: 'ZERODHA',
  connected: false,
  sessionState: 'NOT_CONNECTED',
};

describe('currentState', () => {
  it('moves with the clock, without a reload', () => {
    const account = live('2026-12-11T06:00');
    expect(currentState(account, ist('2026-12-10T15:00'))).toBe('LIVE');
    expect(currentState(account, ist('2026-12-11T05:52'))).toBe('EXPIRING_SOON');
    expect(currentState(account, ist('2026-12-11T05:59:45'))).toBe('EXPIRED');
  });

  it('keeps server states that do not depend on the clock', () => {
    expect(currentState(neverConnected, ist('2026-12-10T10:00'))).toBe('NOT_CONNECTED');
    expect(currentState(expired, ist('2026-12-10T10:00'))).toBe('EXPIRED');
  });
});

describe('connectionPrompt', () => {
  const now = ist('2026-12-10T09:00');
  it.each([
    [[], 'welcome'],
    [[neverConnected], 'finish-setup'],
    [[expired], 'reconnect'],
    [[expired, live('2026-12-11T06:00')], null],
  ] as const)('%j → %s', (accounts, kind) => {
    expect(connectionPrompt([...accounts], now)).toBe(kind);
  });
});

describe('overallState', () => {
  it('shows the most urgent live state', () => {
    const now = ist('2026-12-11T05:55');
    expect(overallState([live('2026-12-11T06:00'), live('2026-12-11T09:00')], now)).toBe(
      'EXPIRING_SOON',
    );
    expect(overallState([], now)).toBe('NONE');
    expect(overallState([expired, neverConnected], now)).toBe('EXPIRED');
  });
});

describe('warnings', () => {
  const account = live('2026-12-10T12:00');
  it.each([
    ['2026-12-10T11:49', null],
    ['2026-12-10T11:50', 10],
    ['2026-12-10T11:55', 5],
    ['2026-12-10T11:58', 5],
  ])('at %s IST the due warning is %s', (time, due) => {
    expect(dueWarning(account, ist(time))).toBe(due);
  });

  it('rounds minutes left up', () => {
    expect(minutesLeft(account, ist('2026-12-10T11:55:50'))).toBe(5);
  });
});

describe('dates', () => {
  it('uses the Indian date, not UTC', () => {
    expect(istDate(ist('2026-12-10T02:00'))).toBe('2026-12-10'); // still 9 Dec in UTC
  });

  it('warns about an early Zerodha login only before 07:00 IST', () => {
    expect(earlyKiteLogin('ZERODHA', ist('2026-12-10T06:40'))).toBe(true);
    expect(earlyKiteLogin('ZERODHA', ist('2026-12-10T07:05'))).toBe(false);
    expect(earlyKiteLogin('UPSTOX', ist('2026-12-10T06:40'))).toBe(false);
  });
});
