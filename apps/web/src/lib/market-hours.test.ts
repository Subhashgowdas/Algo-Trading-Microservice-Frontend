import { describe, expect, it } from 'vitest';

import { greeting, marketStatus } from './market-hours';

/** An IST wall-clock time as a Date (IST is UTC+05:30, no daylight saving). */
const ist = (iso: string) => new Date(`${iso}+05:30`);

describe('marketStatus', () => {
  it.each([
    ['2026-12-10T08:59', 'closed', 'Opens 09:15 today'], // Thursday, before pre-open
    ['2026-12-10T09:00', 'pre-open', 'Opens 09:15'],
    ['2026-12-10T09:15', 'open', 'Closes 15:30'],
    ['2026-12-10T15:29', 'open', 'Closes 15:30'],
    ['2026-12-10T15:30', 'closed', 'Opens 09:15 tomorrow'],
    ['2026-12-11T16:00', 'closed', 'Opens 09:15 Monday'], // Friday evening
    ['2026-12-12T11:00', 'closed', 'Opens 09:15 Monday'], // Saturday
    ['2026-12-13T11:00', 'closed', 'Opens 09:15 Monday'], // Sunday
  ])('%s IST is %s', (time, phase, next) => {
    expect(marketStatus(ist(time))).toEqual({ phase, next });
  });

  it('uses IST whatever the machine time zone', () => {
    expect(marketStatus(new Date('2026-12-10T04:00:00Z')).phase).toBe('open'); // 09:30 IST
  });
});

describe('greeting', () => {
  it.each([
    ['2026-12-10T06:00', 'Good morning'],
    ['2026-12-10T13:00', 'Good afternoon'],
    ['2026-12-10T20:00', 'Good evening'],
  ])('%s IST', (time, text) => {
    expect(greeting(ist(time))).toBe(text);
  });
});
