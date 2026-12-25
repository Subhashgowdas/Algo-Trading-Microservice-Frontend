import { describe, expect, it } from 'vitest';

import {
  type BookOrder,
  countByFilter,
  dataAge,
  matches,
  orderActions,
  priceText,
  repeatTicket,
} from './model';

const order = (extra: Partial<BookOrder> = {}): BookOrder => ({
  id: 1,
  planId: 9,
  brokerCode: 'ZERODHA',
  instrument: 'NSE:INFY',
  role: 'ENTRY',
  side: 'BUY',
  type: 'LIMIT',
  quantity: 10,
  filledQuantity: 0,
  limitPrice: 1500,
  triggerPrice: null,
  averagePrice: null,
  status: 'OPEN',
  brokerStatus: 'OPEN',
  statusMessage: null,
  tag: 'AT123',
  brokerOrderId: '151',
  variety: 'REGULAR',
  product: 'CNC',
  validity: 'DAY',
  validityMinutes: null,
  viaGtt: false,
  cancelRequested: false,
  changePending: false,
  modifyCount: 0,
  createdAt: '2026-12-22T04:00:00Z',
  sentAt: '2026-12-22T04:00:00Z',
  filledAt: null,
  updatedAt: '2026-12-22T04:00:00Z',
  planStatus: 'PENDING_ENTRY',
  planSide: 'LONG',
  planExitRequested: false,
  ...extra,
});

describe('order book', () => {
  it('filters by status, with live orders under Open', () => {
    const orders = [
      order({ status: 'OPEN' }),
      order({ status: 'UNKNOWN' }),
      order({ status: 'FILLED' }),
      order({ status: 'REJECTED' }),
    ];
    expect(countByFilter(orders)).toEqual({
      ALL: 4,
      OPEN: 2,
      FILLED: 1,
      CANCELLED: 0,
      REJECTED: 1,
    });
    expect(matches(order({ status: 'PENDING_SEND' }), 'OPEN')).toBe(true);
    expect(matches(order({ status: 'CANCELLED' }), 'OPEN')).toBe(false);
  });

  it('shows the price as placed', () => {
    expect(priceText(order({ type: 'MARKET', limitPrice: null }))).toBe('Market');
    expect(priceText(order())).toBe('1,500');
    expect(priceText(order({ type: 'SL', limitPrice: 1480, triggerPrice: 1481 }))).toBe(
      '1,480 · trigger 1,481',
    );
    expect(priceText(order({ type: 'SL_M', limitPrice: null, triggerPrice: 1490 }))).toBe(
      'trigger 1,490',
    );
  });

  it('cancels a waiting entry, but never a stop or target on its own', () => {
    expect(orderActions(order())).toEqual({
      change: true,
      cancel: true,
      exit: false,
      repeat: true,
      wait: null,
    });
    const stop = order({ role: 'STOP', type: 'SL_M', planStatus: 'OPEN' });
    expect(orderActions(stop)).toMatchObject({
      change: true,
      cancel: false,
      exit: true,
      repeat: false,
    });
    expect(orderActions({ ...stop, planExitRequested: true })).toMatchObject({
      change: false,
      exit: false,
    });
    expect(orderActions(order({ status: 'FILLED' }))).toMatchObject({
      change: false,
      cancel: false,
      repeat: true,
    });
  });

  it('says why a change must wait', () => {
    expect(orderActions(order({ changePending: true })).wait).toContain('change is on its way');
    expect(orderActions(order({ cancelRequested: true })).wait).toContain('cancel');
    expect(orderActions(order({ status: 'UNKNOWN' })).wait).toContain('Checking');
    expect(orderActions(order({ variety: 'ICEBERG' })).wait).toContain('iceberg');
    expect(orderActions(order({ role: 'STOP', planStatus: 'OPEN', viaGtt: true })).wait).toContain(
      'GTT',
    );
  });

  it('repeats a plan with its prices and choices, sized again by the engine', () => {
    expect(
      repeatTicket({
        instrument: 'NSE:INFY',
        side: 'LONG',
        entryType: 'LIMIT',
        entryPrice: 1450,
        stopPrice: 1430,
        targetPrice: 1500,
        product: 'CNC',
        entryVariety: 'GTT',
        entryValidity: 'DAY',
        entryValidityMinutes: null,
        icebergLegs: null,
      }),
    ).toEqual({
      instrument: 'NSE:INFY',
      side: 'LONG',
      entryType: 'LIMIT',
      entryPrice: '1450',
      stopPrice: '1430',
      targetPrice: '1500',
      quantity: '',
      product: 'CNC',
      variety: 'GTT',
      validity: 'DAY',
      validityMinutes: '',
      icebergLegs: '',
    });
  });

  it('says how old the data is', () => {
    expect(dataAge(10_000, 11_000)).toBe('just now');
    expect(dataAge(10_000, 22_000)).toBe('12 s ago');
    expect(dataAge(0, 190_000)).toBe('3 min ago');
  });
});
