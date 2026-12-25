import { describe, expect, it } from 'vitest';

import {
  type Draft,
  type ItemBody,
  bodyFor,
  draftsOf,
  isDirty,
  isLive,
  itemFromPlan,
  itemSummary,
  moveDraft,
  outcomeTone,
  placeSummary,
  savedKey,
} from './model';

const infy: ItemBody = {
  instrument: 'NSE:INFY',
  side: 'LONG',
  entryType: 'LIMIT',
  entryPrice: 1500,
  stopPrice: 1480,
  targetPrice: 1550,
  quantity: 10,
  product: 'MIS',
};
const tcs: ItemBody = {
  instrument: 'NSE:TCS',
  side: 'SHORT',
  entryType: 'MARKET',
  stopPrice: 3100,
  targetPrice: 2900,
};
const saved = {
  name: 'Hedge',
  items: [
    {
      id: 1,
      position: 0,
      request: infy,
      planId: null,
      orderId: null,
      placedAt: null,
      planStatus: null,
    },
    {
      id: 2,
      position: 1,
      request: tcs,
      planId: null,
      orderId: null,
      placedAt: null,
      planStatus: null,
    },
  ],
};

describe('baskets', () => {
  it('starts the editor again when the saved basket changes, not when it is placed', () => {
    const basket = { id: 7, ...saved };
    const placed = {
      ...basket,
      items: basket.items.map((i) => ({ ...i, planId: 41, planStatus: 'OPEN' as const })),
    };
    expect(savedKey(placed)).toBe(savedKey(basket));
    expect(savedKey({ ...basket, name: 'Hedge 2' })).not.toBe(savedKey(basket));
    expect(savedKey({ ...basket, items: basket.items.slice(1) })).not.toBe(savedKey(basket));
  });

  it('takes a ticket’s plan without its broker or key', () => {
    expect(itemFromPlan({ ...infy, brokerCode: 'ZERODHA', clientKey: 't-1' })).toEqual(infy);
  });

  it('sends the basket whole, keeping saved items by id', () => {
    const drafts: Draft[] = [...draftsOf(saved), { id: null, request: infy }];
    expect(bodyFor(' Hedge ', 'PAPER', drafts)).toEqual({
      name: 'Hedge',
      brokerCode: 'PAPER',
      items: [
        { id: 1, request: infy },
        { id: 2, request: tcs },
        { id: null, request: infy },
      ],
    });
  });

  it('knows when the basket was edited', () => {
    expect(isDirty(saved, 'Hedge', draftsOf(saved))).toBe(false);
    expect(isDirty(saved, 'Hedge 2', draftsOf(saved))).toBe(true);
    expect(isDirty(saved, 'Hedge', moveDraft(draftsOf(saved), 0, 1))).toBe(true);
  });

  it('moves items, never past either end', () => {
    const drafts = draftsOf(saved);
    expect(moveDraft(drafts, 1, -1).map((d) => d.id)).toEqual([2, 1]);
    expect(moveDraft(drafts, 0, -1)).toBe(drafts);
    expect(moveDraft(drafts, 1, 1)).toBe(drafts);
  });

  it('sums an item up in a line', () => {
    expect(itemSummary(infy)).toBe('Buy · limit 1,500 · stop 1,480 · target 1,550 · qty 10 · MIS');
    expect(itemSummary(tcs)).toBe(
      'Sell · at market · stop 3,100 · target 2,900 · qty sized by the engine',
    );
  });

  it('skips an item whose plan is still waiting or open', () => {
    expect(isLive({ planStatus: 'OPEN' })).toBe(true);
    expect(isLive({ planStatus: 'PENDING_ENTRY' })).toBe(true);
    expect(isLive({ planStatus: 'CLOSED' })).toBe(false);
    expect(isLive({ planStatus: null })).toBe(false);
  });

  it('says how far placing went', () => {
    const result = (outcome: 'PLACED' | 'REFUSED' | 'NOT_SENT') => ({
      itemId: 1,
      outcome,
      plan: null,
      code: null,
      message: null,
    });
    expect(placeSummary({ complete: true, results: [result('PLACED'), result('PLACED')] })).toBe(
      'All 2 placed.',
    );
    expect(
      placeSummary({
        complete: false,
        results: [result('PLACED'), result('REFUSED'), result('NOT_SENT')],
      }),
    ).toMatch(/^1 of 3 placed/);
    expect(outcomeTone('REFUSED')).toBe('down');
    expect(outcomeTone('NOT_SENT')).toBe('neutral');
  });
});
