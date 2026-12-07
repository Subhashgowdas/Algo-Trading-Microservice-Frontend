import { describe, expect, it } from 'vitest';

import { describeUserAgent, formatDateTime, formatRelative } from './format';

describe('format', () => {
  it('shows times in IST', () => {
    expect(formatDateTime('2026-12-07T04:00:00Z')).toBe('7 Dec, 09:30 IST');
    expect(formatDateTime(undefined)).toBe('—');
    expect(formatDateTime('not a date')).toBe('—');
  });

  it('describes relative times', () => {
    const now = Date.parse('2026-12-07T10:00:00Z');
    expect(formatRelative('2026-12-07T09:59:30Z', now)).toBe('just now');
    expect(formatRelative('2026-12-07T09:55:00Z', now)).toBe('5 minutes ago');
    expect(formatRelative('2026-12-07T12:00:00Z', now)).toBe('in 2 hours');
  });

  it('recognises common browsers', () => {
    expect(
      describeUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      ),
    ).toBe('Chrome on Windows');
    expect(
      describeUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0',
      ),
    ).toBe('Edge on Windows');
    expect(
      describeUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:133.0) Gecko/20100101 Firefox/133.0',
      ),
    ).toBe('Firefox on macOS');
    expect(describeUserAgent('PostmanRuntime/7.43.0')).toBe('API client');
    expect(describeUserAgent(null)).toBe('Unknown browser');
  });
});
