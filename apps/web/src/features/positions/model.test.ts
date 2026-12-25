import { describe, expect, it } from 'vitest';

import {
  convertLabel,
  convertNote,
  holdingValue,
  pnlTone,
  positionWait,
  signedQuantity,
  sortBrokerPositions,
  totalPnl,
  type BrokerPositionView,
} from './model';

const row = (instrument: string, quantity: number): BrokerPositionView => ({
  instrument,
  product: 'MIS',
  quantity,
  averagePrice: 100,
  lastPrice: 101,
  pnl: null,
  overnight: false,
  managed: false,
});

describe('positions', () => {
  it('adds up only the P&Ls that are known', () => {
    expect(totalPnl([{ pnl: 200 }, { pnl: null }, { pnl: -50 }])).toBe(150);
    expect(totalPnl([{ pnl: null }])).toBeNull();
    expect(totalPnl([])).toBeNull();
  });

  it('colours profit and loss', () => {
    expect(pnlTone(5)).toBe('up');
    expect(pnlTone(-5)).toBe('down');
    expect(pnlTone(0)).toBe('flat');
    expect(pnlTone(null)).toBe('flat');
  });

  it('names a conversion by what it does', () => {
    expect(convertLabel('CNC')).toBe('Hold overnight (CNC)');
    expect(convertLabel('NRML')).toBe('Hold overnight (NRML)');
    expect(convertLabel('MIS')).toBe('Make intraday (MIS)');
  });

  it('says the stop and target come off before converting', () => {
    expect(convertNote({ product: 'MIS', protection: 'ORDERS' }, 'CNC')).toMatch(
      /^Its stop and target orders are cancelled first.*in CNC/,
    );
    expect(convertNote({ product: 'CNC', protection: 'GTT' }, 'MIS')).toMatch(
      /^Its stop and target GTT is deleted first.*day orders in MIS/,
    );
  });

  it('has no actions while closing or converting', () => {
    expect(positionWait({ exitRequested: true, convertTo: null })).toMatch(/^Closing/);
    expect(positionWait({ exitRequested: false, convertTo: 'CNC' })).toBe('Converting to CNC…');
    expect(positionWait({ exitRequested: false, convertTo: null })).toBeNull();
  });

  it('shows the broker’s open positions before those closed today', () => {
    const sorted = sortBrokerPositions([row('NSE:TCS', 0), row('NSE:INFY', -5), row('NSE:ACC', 3)]);
    expect(sorted.map((r) => r.instrument)).toEqual(['NSE:ACC', 'NSE:INFY', 'NSE:TCS']);
  });

  it('signs quantities as the broker does', () => {
    expect(signedQuantity('LONG', 10)).toBe('+10');
    expect(signedQuantity('SHORT', 10)).toBe('−10');
  });

  it('values holdings with the shares awaiting delivery', () => {
    expect(holdingValue({ quantity: 4, t1Quantity: 1, lastPrice: 100 })).toBe(500);
    expect(holdingValue({ quantity: 4, t1Quantity: 0, lastPrice: null })).toBeNull();
  });
});
