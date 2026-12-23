import { describe, expect, it } from 'vitest';

import { nextCutoff, parseDailyCutoff } from './cutoff';

const IST = { minuteOfDay: 6 * 60, offsetMinutes: 330 };

describe('parseDailyCutoff', () => {
  it('reads a time with its UTC offset', () => {
    expect(parseDailyCutoff('06:00+05:30')).toEqual(IST);
    expect(parseDailyCutoff('23:15-04:00')).toEqual({
      minuteOfDay: 23 * 60 + 15,
      offsetMinutes: -240,
    });
  });

  it('treats off and empty as no cutoff', () => {
    expect(parseDailyCutoff('off')).toBeNull();
    expect(parseDailyCutoff(' ')).toBeNull();
  });

  it('rejects anything else', () => {
    for (const bad of ['6:00+05:30', '06:00', '24:00+00:00', '06:60+00:00', '06:00+15:00', 'six']) {
      expect(parseDailyCutoff(bad), bad).toBeUndefined();
    }
  });
});

describe('nextCutoff', () => {
  it('ends a session started in the evening at 06:00 IST the next morning', () => {
    const start = Date.parse('2026-12-23T20:00:00+05:30');
    expect(nextCutoff(start, IST)).toBe(Date.parse('2026-12-24T06:00:00+05:30'));
  });

  it('ends a session started before 06:00 at 06:00 the same day', () => {
    const start = Date.parse('2026-12-24T05:59:00+05:30');
    expect(nextCutoff(start, IST)).toBe(Date.parse('2026-12-24T06:00:00+05:30'));
  });

  it('gives a full day to a session started exactly at the cutoff', () => {
    const start = Date.parse('2026-12-24T06:00:00+05:30');
    expect(nextCutoff(start, IST)).toBe(Date.parse('2026-12-25T06:00:00+05:30'));
  });

  it('works across the UTC date line', () => {
    // 03:00 UTC is 08:30 IST: the next cutoff is tomorrow 00:30 UTC.
    const start = Date.parse('2026-12-24T03:00:00Z');
    expect(nextCutoff(start, IST)).toBe(Date.parse('2026-12-25T00:30:00Z'));
  });
});
