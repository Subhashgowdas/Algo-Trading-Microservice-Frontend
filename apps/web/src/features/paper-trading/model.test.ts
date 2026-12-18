import type { BrokerAccountView } from '@algotrade/api-client';
import { describe, expect, it } from 'vitest';

import {
  type Check,
  EMPTY_TICKET,
  brokerChoices,
  brokerName,
  brokerReadiness,
  byLayer,
  formatPnl,
  killSwitchState,
  newClientKey,
  planNote,
  parsePrices,
  rewardToRisk,
  toBody,
  usedShare,
} from './model';

describe('toBody', () => {
  const ticket = {
    ...EMPTY_TICKET,
    instrument: ' nse:infy ',
    stopPrice: '1490',
    targetPrice: '1530.5',
    reason: '  breakout above range ',
  };

  it('builds a market plan and leaves sizing to the engine', () => {
    expect(toBody(ticket)).toEqual({
      brokerCode: 'PAPER',
      instrument: 'NSE:INFY',
      side: 'LONG',
      entryType: 'MARKET',
      stopPrice: 1490,
      targetPrice: 1530.5,
      reason: 'breakout above range',
    });
  });

  it('names the broker the plan goes to', () => {
    expect(toBody(ticket, 'ZERODHA')?.brokerCode).toBe('ZERODHA');
  });

  it('needs an entry price for a limit plan', () => {
    expect(toBody({ ...ticket, entryType: 'LIMIT' })).toBeNull();
    expect(toBody({ ...ticket, entryType: 'LIMIT', entryPrice: '1500' })?.entryPrice).toBe(1500);
  });

  it('passes a planned quantity', () => {
    expect(toBody({ ...ticket, quantity: '25' })?.quantity).toBe(25);
    expect(toBody({ ...ticket, quantity: '2.5' })).toBeNull();
    expect(toBody({ ...ticket, quantity: '0' })).toBeNull();
  });

  it('waits for a valid instrument and prices', () => {
    expect(toBody({ ...ticket, instrument: 'INFY' })).toBeNull();
    expect(toBody({ ...ticket, stopPrice: '' })).toBeNull();
    expect(toBody({ ...ticket, targetPrice: '-5' })).toBeNull();
    expect(toBody({ ...ticket, stopPrice: '1.234' })).toBeNull();
  });
});

describe('rewardToRisk', () => {
  it('works for both sides', () => {
    expect(rewardToRisk('LONG', 100, 98, 104)).toBe(2);
    expect(rewardToRisk('SHORT', 100, 102, 97)).toBe(1.5);
  });

  it('is unknown when the stop or target is on the wrong side', () => {
    expect(rewardToRisk('LONG', 100, 101, 104)).toBeNull();
    expect(rewardToRisk('SHORT', 100, 102, 103)).toBeNull();
    expect(rewardToRisk('LONG', null, 98, 104)).toBeNull();
  });
});

describe('byLayer', () => {
  it('keeps the engine order and drops empty layers', () => {
    const check = (code: string, layer: Check['layer']): Check => ({
      code,
      layer,
      passed: true,
      message: '',
    });
    const groups = byLayer([
      check('REENTRY_WAIT', 'BEHAVIOUR'),
      check('PRICE_FRESH', 'SAFETY'),
      check('FUNDS', 'CAPITAL'),
    ]);
    expect(groups.map((g) => g.layer)).toEqual(['SAFETY', 'CAPITAL', 'BEHAVIOUR']);
  });
});

describe('parsePrices', () => {
  it('reads one instrument and price per line or comma', () => {
    expect(parsePrices('nse:infy 1500\nNSE:TCS 4000.25, NSE:SBIN 800')).toEqual({
      ok: true,
      prices: [
        { instrument: 'NSE:INFY', price: 1500 },
        { instrument: 'NSE:TCS', price: 4000.25 },
        { instrument: 'NSE:SBIN', price: 800 },
      ],
    });
  });

  it('names the first line it cannot read', () => {
    expect(parsePrices('NSE:INFY 1500\nINFY 10')).toEqual({ ok: false, line: 'INFY 10' });
    expect(parsePrices('NSE:INFY')).toEqual({ ok: false, line: 'NSE:INFY' });
  });
});

describe('formatting', () => {
  it('signs profit and loss', () => {
    expect(formatPnl(1200)).toBe('+₹1,200');
    expect(formatPnl(-800.5)).toBe('−₹800.5');
    expect(formatPnl(null)).toBe('—');
  });

  it('bounds the used share', () => {
    expect(usedShare(1000, 250)).toBe(0.75);
    expect(usedShare(1000, 1500)).toBe(0);
    expect(usedShare(0, 0)).toBe(0);
  });
});

describe('order core', () => {
  it('makes client keys order-service accepts, a new one each time', () => {
    const a = newClientKey();
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(newClientKey()).not.toBe(a);
  });

  const plan = { status: 'OPEN' as const, exitRequested: false, orders: [], statusMessage: null };

  it('says what is in flight on a plan', () => {
    expect(planNote(plan)).toBeNull();
    expect(planNote({ ...plan, exitRequested: true })).toMatch(/Exit in progress/);
    expect(planNote({ ...plan, orders: [{ status: 'UNKNOWN' as const }] } as never)).toMatch(/never sent twice/);
    expect(planNote({ ...plan, status: 'FAILED', statusMessage: 'Refused: margin' })).toBe('Refused: margin');
  });

  it('tells an on switch from one going off tomorrow', () => {
    const view = { on: true, reason: null, engagedAt: null, releaseAt: null, platformOn: false, platformReason: null };
    expect(killSwitchState(view)).toBe('on');
    expect(killSwitchState({ ...view, releaseAt: '2026-12-17T18:30:00Z' })).toBe('releasing');
    expect(killSwitchState({ ...view, on: false })).toBe('off');
  });
});

describe('brokers', () => {
  const now = Date.parse('2026-12-18T05:00:00Z'); // 10:30 IST
  const zerodha = (patch: Partial<BrokerAccountView>): BrokerAccountView[] => [
    { brokerCode: 'ZERODHA', connected: true, ...patch },
  ];

  it('offers paper first, then what the server switched on', () => {
    expect(brokerChoices(undefined)).toEqual(['PAPER']);
    expect(brokerChoices(['PAPER', 'ZERODHA'])).toEqual(['PAPER', 'ZERODHA']);
    expect(brokerChoices(['ZERODHA', 'PAPER', 'ZERODHA'])).toEqual(['PAPER', 'ZERODHA']);
  });

  it('names brokers for people', () => {
    expect(brokerName('PAPER')).toBe('Paper');
    expect(brokerName('ZERODHA')).toBe('Zerodha');
    expect(brokerName('ANGEL')).toBe('ANGEL');
  });

  it('paper is always ready', () => {
    expect(brokerReadiness('PAPER', undefined, now)).toBe('paper');
  });

  it('a live broker needs to be set up, then a login each day', () => {
    expect(brokerReadiness('ZERODHA', [], now)).toBe('setup');
    expect(brokerReadiness('ZERODHA', undefined, now)).toBe('setup');
    expect(
      brokerReadiness('ZERODHA', zerodha({ sessionState: 'LIVE', sessionExpiresAt: '2026-12-19T00:30:00Z' }), now),
    ).toBe('live');
    expect(brokerReadiness('ZERODHA', zerodha({ sessionState: 'EXPIRED' }), now)).toBe('login');
    expect(brokerReadiness('ZERODHA', zerodha({ sessionState: 'NOT_CONNECTED', connected: false }), now)).toBe(
      'login',
    );
  });

  it('a session that ran out while the page was open needs a login again', () => {
    expect(
      brokerReadiness('ZERODHA', zerodha({ sessionState: 'LIVE', sessionExpiresAt: '2026-12-18T04:59:00Z' }), now),
    ).toBe('login');
  });
});
