import type { BrokerAccountView } from '@algotrade/api-client';
import { describe, expect, it } from 'vitest';

import {
  type BrokerChoices,
  type Check,
  EMPTY_TICKET,
  brokerChoices,
  brokerName,
  brokerReadiness,
  byLayer,
  changeBody,
  changeable,
  defaultProductFor,
  entrySummary,
  fitChoices,
  type GttView,
  gttFor,
  gttNote,
  gttSummary,
  isLiveGtt,
  formatPnl,
  killSwitchState,
  moreProblems,
  moreSummary,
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
  };

  it('builds a market plan and leaves sizing to the engine', () => {
    expect(toBody(ticket)).toEqual({
      brokerCode: 'PAPER',
      instrument: 'NSE:INFY',
      side: 'LONG',
      entryType: 'MARKET',
      stopPrice: 1490,
      targetPrice: 1530.5,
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
    expect(planNote({ ...plan, orders: [{ status: 'UNKNOWN' as const }] } as never)).toMatch(
      /never sent twice/,
    );
    expect(planNote({ ...plan, status: 'FAILED', statusMessage: 'Refused: margin' })).toBe(
      'Refused: margin',
    );
  });

  it('tells an on switch from one going off tomorrow', () => {
    const view = {
      on: true,
      reason: null,
      engagedAt: null,
      releaseAt: null,
      platformOn: false,
      platformReason: null,
    };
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
      brokerReadiness(
        'ZERODHA',
        zerodha({ sessionState: 'LIVE', sessionExpiresAt: '2026-12-19T00:30:00Z' }),
        now,
      ),
    ).toBe('live');
    expect(brokerReadiness('ZERODHA', zerodha({ sessionState: 'EXPIRED' }), now)).toBe('login');
    expect(
      brokerReadiness('ZERODHA', zerodha({ sessionState: 'NOT_CONNECTED', connected: false }), now),
    ).toBe('login');
  });

  it('a session that ran out while the page was open needs a login again', () => {
    expect(
      brokerReadiness(
        'ZERODHA',
        zerodha({ sessionState: 'LIVE', sessionExpiresAt: '2026-12-18T04:59:00Z' }),
        now,
      ),
    ).toBe('login');
  });
});

describe('product, variety and validity', () => {
  const ticket = {
    ...EMPTY_TICKET,
    instrument: 'NSE:INFY',
    stopPrice: '1490',
    targetPrice: '1530',
  };
  const zerodha: BrokerChoices = {
    brokerCode: 'ZERODHA',
    simulated: false,
    products: ['CNC', 'NRML', 'MTF'],
    defaultProduct: { NSE: 'CNC', BSE: 'CNC', NFO: 'NRML' },
    varieties: ['REGULAR', 'AMO', 'ICEBERG'],
    validities: ['DAY', 'IOC', 'TTL'],
    note: null,
  };
  const paper: BrokerChoices = {
    ...zerodha,
    brokerCode: 'PAPER',
    simulated: true,
    products: ['CNC', 'MIS', 'NRML', 'MTF'],
    varieties: ['REGULAR'],
    validities: ['DAY'],
  };

  it('sends nothing extra for a regular order for the day in the default product', () => {
    const body = toBody(ticket, 'ZERODHA');
    expect(body).not.toHaveProperty('product');
    expect(body).not.toHaveProperty('variety');
    expect(body).not.toHaveProperty('validity');
  });

  it('sends what was chosen, with its legs and minutes', () => {
    expect(
      toBody(
        {
          ...ticket,
          product: 'MTF',
          variety: 'ICEBERG',
          icebergLegs: '4',
          validity: 'TTL',
          validityMinutes: '30',
        },
        'ZERODHA',
      ),
    ).toMatchObject({
      product: 'MTF',
      variety: 'ICEBERG',
      icebergLegs: 4,
      validity: 'TTL',
      validityMinutes: 30,
    });
    expect(toBody({ ...ticket, variety: 'AMO', validity: 'IOC' }, 'ZERODHA')).toMatchObject({
      variety: 'AMO',
      validity: 'IOC',
    });
  });

  it('leaves out legs and minutes the variety and validity do not use', () => {
    const body = toBody({ ...ticket, icebergLegs: '4', validityMinutes: '30' }, 'ZERODHA');
    expect(body).not.toHaveProperty('icebergLegs');
    expect(body).not.toHaveProperty('validityMinutes');
  });

  it('holds the ticket back until legs and minutes are in range', () => {
    expect(moreProblems({ ...ticket, validity: 'TTL' })).toHaveLength(1);
    expect(moreProblems({ ...ticket, validity: 'TTL', validityMinutes: '376' })).toHaveLength(1);
    expect(moreProblems({ ...ticket, validity: 'TTL', validityMinutes: '375' })).toEqual([]);
    expect(moreProblems({ ...ticket, variety: 'ICEBERG', icebergLegs: '1' })).toHaveLength(1);
    expect(moreProblems({ ...ticket, variety: 'ICEBERG', icebergLegs: '51' })).toHaveLength(1);
    expect(
      moreProblems({ ...ticket, variety: 'ICEBERG', icebergLegs: '5', quantity: '4' }),
    ).toEqual(['An iceberg needs at least one unit per leg.']);
    expect(toBody({ ...ticket, validity: 'TTL' }, 'ZERODHA')).toBeNull();
    expect(toBody({ ...ticket, variety: 'ICEBERG' }, 'ZERODHA')).toBeNull();
  });

  it("knows the broker's product for the instrument's exchange", () => {
    expect(defaultProductFor(zerodha, 'nse:infy')).toBe('CNC');
    expect(defaultProductFor(zerodha, 'NFO:NIFTY26DECFUT')).toBe('NRML');
    expect(defaultProductFor(zerodha, 'INFY')).toBeNull();
    expect(defaultProductFor(undefined, 'NSE:INFY')).toBeNull();
  });

  it('puts back what another broker does not offer', () => {
    const chosen = {
      ...ticket,
      product: 'MIS' as const,
      variety: 'AMO' as const,
      validity: 'IOC' as const,
    };
    expect(fitChoices(chosen, paper)).toMatchObject({
      product: 'MIS',
      variety: 'REGULAR',
      validity: 'DAY',
    });
    expect(fitChoices(chosen, zerodha)).toMatchObject({ product: '', variety: 'AMO' });
    const same = { ...ticket, variety: 'AMO' as const };
    expect(fitChoices(same, zerodha)).toBe(same);
    expect(fitChoices(same, undefined)).toBe(same);
  });

  it('sums up the choices for the More button and the plan row', () => {
    expect(moreSummary(ticket)).toBeNull();
    expect(
      moreSummary({
        ...ticket,
        variety: 'ICEBERG',
        icebergLegs: '3',
        validity: 'TTL',
        validityMinutes: '30',
      }),
    ).toBe('Iceberg 3 legs · TTL 30 min');
    expect(moreSummary({ ...ticket, product: 'MTF', variety: 'AMO', validity: 'IOC' })).toBe(
      'MTF · AMO · IOC',
    );
    expect(
      entrySummary({
        product: 'CNC',
        entryVariety: 'REGULAR',
        entryValidity: 'DAY',
        entryValidityMinutes: null,
        icebergLegs: null,
      }),
    ).toBe('CNC');
    expect(
      entrySummary({
        product: 'NRML',
        entryVariety: 'ICEBERG',
        entryValidity: 'TTL',
        entryValidityMinutes: 15,
        icebergLegs: 4,
      }),
    ).toBe('NRML · Iceberg 4 legs · TTL 15 min');
  });
});

describe('changing a plan', () => {
  const order = (role: 'ENTRY' | 'STOP' | 'TARGET', extra = {}) =>
    ({
      role,
      status: 'OPEN',
      modifyCount: 0,
      changePending: false,
      cancelRequested: false,
      ...extra,
    }) as never;
  const waiting = {
    status: 'PENDING_ENTRY' as const,
    entryType: 'LIMIT' as const,
    exitRequested: false,
    orders: [order('ENTRY', { modifyCount: 3 })],
  };

  it('lets a waiting limit change its entry, and an open position only its stop and target', () => {
    expect(changeable(waiting)).toEqual({
      entry: true,
      stop: true,
      target: true,
      left: 22,
      wait: null,
    });
    expect(changeable({ ...waiting, entryType: 'MARKET' })?.entry).toBe(false);
    const open = {
      ...waiting,
      status: 'OPEN' as const,
      orders: [
        order('ENTRY', { status: 'FILLED' }),
        order('STOP', { modifyCount: 25 }),
        order('TARGET'),
      ],
    };
    expect(changeable(open)).toMatchObject({ entry: false, left: 0 });
    expect(changeable(open)?.wait).toMatch(/25 changes/);
    expect(changeable({ ...open, exitRequested: true })).toBeNull();
    expect(changeable({ ...waiting, status: 'CLOSED' })).toBeNull();
  });

  it('waits while a change, a cancel or a lookup is on its way', () => {
    expect(
      changeable({ ...waiting, orders: [order('ENTRY', { changePending: true })] })?.wait,
    ).toMatch(/change is on its way/);
    expect(
      changeable({ ...waiting, orders: [order('ENTRY', { cancelRequested: true })] })?.wait,
    ).toMatch(/cancel/);
    const looking = changeable({ ...waiting, orders: [order('ENTRY', { status: 'UNKNOWN' })] });
    expect(looking?.left).toBeNull();
    expect(looking?.wait).toMatch(/Checking/);
  });

  it('sends only the prices that change', () => {
    const plan = { entryPrice: 100, stopPrice: 95, targetPrice: 110 };
    const all = { entry: true, stop: true, target: true };
    expect(
      changeBody(plan, all, { entry: '100', stop: '96.5', target: '110' }, 'k-12345678'),
    ).toEqual({
      ok: true,
      body: { clientKey: 'k-12345678', stopPrice: 96.5 },
    });
    expect(changeBody(plan, all, { entry: '100.00', stop: '95', target: '110' }, 'k')).toEqual({
      ok: false,
      error: 'Nothing changed.',
    });
    expect(changeBody(plan, all, { entry: '', stop: '95', target: '110' }, 'k')).toEqual({
      ok: false,
      error: 'Entry price is empty.',
    });
    expect(
      changeBody(plan, { ...all, entry: false }, { entry: '', stop: '95', target: '120' }, 'k'),
    ).toEqual({
      ok: true,
      body: { clientKey: 'k', targetPrice: 120 },
    });
  });
});

describe('GTT', () => {
  const gtt = (extra: Partial<GttView> = {}): GttView => ({
    id: 1,
    planId: 9,
    brokerCode: 'ZERODHA',
    instrument: 'NSE:INFY',
    role: 'ENTRY',
    side: 'BUY',
    quantity: 10,
    product: 'CNC',
    triggerPrice: 1450,
    limitPrice: 1450,
    targetTrigger: null,
    targetLimit: null,
    lastPrice: 1510,
    state: 'ACTIVE',
    brokerGttId: '123',
    brokerStatus: 'active',
    message: null,
    firedLeg: null,
    deleteRequested: false,
    createdAt: '2026-12-21T05:00:00Z',
    updatedAt: '2026-12-21T05:00:00Z',
    ...extra,
  });
  const protect = (extra: Partial<GttView> = {}) =>
    gtt({
      role: 'PROTECT',
      side: 'SELL',
      triggerPrice: 1470,
      limitPrice: 1455.3,
      targetTrigger: 1560,
      targetLimit: 1560,
      ...extra,
    });

  it('needs a limit for the day, not intraday', () => {
    const ticket = { ...EMPTY_TICKET, variety: 'GTT' as const };
    expect(moreProblems(ticket).join(' ')).toContain('choose Limit');
    expect(moreProblems({ ...ticket, entryType: 'LIMIT', product: 'MIS' }).join(' ')).toContain(
      'intraday',
    );
    expect(moreProblems({ ...ticket, entryType: 'LIMIT', validity: 'IOC' }).join(' ')).toContain(
      'choose Day',
    );
    expect(moreProblems({ ...ticket, entryType: 'LIMIT' })).toEqual([]);
    expect(moreSummary({ ...ticket, entryType: 'LIMIT' })).toBe('GTT');
  });

  it('says what each GTT holds', () => {
    expect(gttSummary(gtt())).toBe('Buy 10 when the price reaches 1,450');
    expect(gttSummary(protect())).toBe(
      'Sell 10 at the stop 1,470 (limit 1,455.3) or the target 1,560',
    );
    expect(gttNote(gtt())).toBeNull();
    expect(gttNote(gtt({ state: 'UNKNOWN' }))).toContain('never placing it twice');
    expect(gttNote(protect({ state: 'TRIGGERED', firedLeg: 'STOP' }))).toBe('Fired at the stop.');
    expect(gttNote(gtt({ state: 'ENDED', brokerStatus: 'expired' }))).toBe(
      'Ended at the broker (expired).',
    );
    expect(gttNote(gtt({ deleteRequested: true }))).toBe('Being deleted at the broker.');
    expect(isLiveGtt(gtt({ state: 'PENDING_SEND' }))).toBe(true);
    expect(isLiveGtt(gtt({ state: 'DELETED' }))).toBe(false);
  });

  it('changes a plan through its GTT, once the broker shows it', () => {
    const waiting = {
      status: 'PENDING_ENTRY' as const,
      entryType: 'LIMIT' as const,
      entryVariety: 'GTT' as const,
      exitRequested: false,
      orders: [],
      gtts: [gtt()],
    };
    expect(changeable(waiting)).toEqual({
      entry: true,
      stop: true,
      target: true,
      left: null,
      wait: null,
    });
    expect(changeable({ ...waiting, gtts: [gtt({ state: 'PENDING_SEND' })] })?.wait).toContain(
      'Placing',
    );
    expect(changeable({ ...waiting, gtts: [gtt({ state: 'TRIGGERED' })] })?.wait).toContain(
      'fired',
    );

    const open = {
      status: 'OPEN' as const,
      entryType: 'LIMIT' as const,
      entryVariety: 'GTT' as const,
      exitRequested: false,
      orders: [],
      gtts: [gtt({ state: 'TRIGGERED' }), protect()],
    };
    expect(gttFor(open)?.role).toBe('PROTECT');
    expect(changeable(open)).toMatchObject({ entry: false, left: null, wait: null });
    // Day orders hold an intraday position's prices: the order rules apply.
    expect(gttFor({ ...open, gtts: [gtt({ state: 'TRIGGERED' })] })).toBeUndefined();
  });
});
