import { describe as group, expect, it } from 'vitest';

import { type InstrumentView, describe, formatExpiry, listNote, stepProblems } from './model';

const infy: InstrumentView = {
  instrument: 'NSE:INFY',
  exchange: 'NSE',
  symbol: 'INFY',
  name: 'INFOSYS',
  instrumentType: 'EQ',
  segment: 'NSE',
  expiry: null,
  strike: null,
  tickSize: 0.05,
  lotSize: 1,
};
const call: InstrumentView = {
  ...infy,
  instrument: 'NFO:NIFTY26DEC24000CE',
  exchange: 'NFO',
  symbol: 'NIFTY26DEC24000CE',
  name: 'NIFTY',
  instrumentType: 'CE',
  segment: 'NFO-OPT',
  expiry: '2026-12-31',
  strike: 24000,
  lotSize: 75,
};

group('instruments', () => {
  it('describes a result in a line', () => {
    expect(describe(infy)).toBe('NSE · Stock');
    expect(describe(call)).toBe('NFO · Call 24000 · 31 Dec 2026 · Lot 75');
    expect(formatExpiry(null)).toBeNull();
  });

  it('finds prices off the tick and quantities off the lot', () => {
    expect(
      stepProblems(
        infy,
        [
          { label: 'Stop', value: 1490.05 },
          { label: 'Target', value: 1530.1 },
        ],
        7,
      ),
    ).toEqual([]);
    expect(stepProblems(infy, [{ label: 'Stop', value: 1490.03 }], undefined)).toEqual([
      'Stop 1490.03 is not a multiple of the tick size 0.05.',
    ]);
    expect(stepProblems(call, [], 100)).toEqual([
      'Quantity must be a multiple of the lot size 75.',
    ]);
    expect(stepProblems(call, [{ label: 'Stop', value: undefined }], 150)).toEqual([]);
  });

  it('says how the list stands', () => {
    const base = {
      brokerCode: 'ZERODHA',
      loadedAt: null,
      count: 0,
      fresh: false,
      loading: false,
      problem: null,
    };
    expect(listNote({ ...base, loading: true })).toMatch(/Loading the instrument list/);
    expect(
      listNote({ ...base, problem: 'Log in to Zerodha today to load the instrument list.' }),
    ).toMatch(/Log in to Zerodha/);
    expect(listNote(base)).toMatch(/not loaded yet/);
    expect(listNote({ ...base, count: 98123, fresh: true })).toBe(
      '98,123 instruments in today’s list.',
    );
  });
});
