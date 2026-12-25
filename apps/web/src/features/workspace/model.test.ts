import { describe, expect, it } from 'vitest';

import {
  changeTone,
  formatChange,
  formatQuotePrice,
  isIndex,
  matchIndices,
  moved,
  splitGtts,
  splitName,
} from './model';

describe('workspace model', () => {
  it('finds indices by any words of their name', () => {
    expect(matchIndices('nifty').map((i) => i.instrument)).toEqual([
      'NSE:NIFTY 50',
      'NSE:NIFTY BANK',
      'NSE:NIFTY FIN SERVICE',
      'NSE:NIFTY MID SELECT',
    ]);
    expect(matchIndices('bank nifty').map((i) => i.symbol)).toEqual(['NIFTY BANK']);
    expect(matchIndices('vix')[0]).toMatchObject({ instrument: 'NSE:INDIA VIX', exchange: 'NSE' });
    expect(matchIndices('  ')).toEqual([]);
    expect(isIndex('BSE:SENSEX')).toBe(true);
    expect(isIndex('NSE:INFY')).toBe(false);
  });

  it('names and prices the way the strip shows them', () => {
    expect(splitName('NSE:INFY')).toEqual({ symbol: 'INFY', exchange: 'NSE' });
    expect(splitName('NSE:NIFTY 50')).toEqual({ symbol: 'NIFTY 50', exchange: 'NSE' });
    expect(formatQuotePrice(25728.55)).toBe('25,728.55');
    expect(formatQuotePrice(null)).toBe('—');
    expect(formatChange({ change: 68.3, changePercent: 0.27 })).toBe('+68.30 (+0.27%)');
    expect(formatChange({ change: -12.05, changePercent: -0.8 })).toBe('-12.05 (-0.80%)');
    expect(formatChange({ change: null, changePercent: null })).toBeNull();
    expect(changeTone({ change: 1 })).toBe('up');
    expect(changeTone({ change: -1 })).toBe('down');
    expect(changeTone(null)).toBe('flat');
  });

  it('moves an instrument up or down the list', () => {
    expect(moved(['A', 'B', 'C'], 'B', -1)).toEqual(['B', 'A', 'C']);
    expect(moved(['A', 'B', 'C'], 'B', 1)).toEqual(['A', 'C', 'B']);
    expect(moved(['A', 'B', 'C'], 'A', -1)).toEqual(['A', 'B', 'C']);
    expect(moved(['A', 'B', 'C'], 'X', 1)).toEqual(['A', 'B', 'C']);
  });
});

describe('GTT list', () => {
  it('shows live GTTs first, then the last finished ones, newest first', () => {
    const g = (id: number, state: string) => ({ id, state }) as never;
    const { active, recent } = splitGtts([
      g(1, 'ACTIVE'),
      g(2, 'DELETED'),
      g(3, 'UNKNOWN'),
      g(4, 'TRIGGERED'),
    ]);
    expect(active.map((x: { id: number }) => x.id)).toEqual([3, 1]);
    expect(recent.map((x: { id: number }) => x.id)).toEqual([4, 2]);
  });
});
