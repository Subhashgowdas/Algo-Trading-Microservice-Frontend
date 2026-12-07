import { describe, expect, it } from 'vitest';

import { checkSameOrigin, CSRF_HEADER } from './csrf';

const APP = 'https://app.example.com';
const h = (entries: Record<string, string>) => new Headers(entries);

describe('checkSameOrigin', () => {
  it('lets reads through', () => {
    expect(checkSameOrigin('GET', h({}), APP).ok).toBe(true);
  });

  it('accepts a same-origin write with the custom header', () => {
    expect(
      checkSameOrigin(
        'POST',
        h({ origin: APP, 'sec-fetch-site': 'same-origin', [CSRF_HEADER]: '1' }),
        APP,
      ).ok,
    ).toBe(true);
  });

  it.each([
    ['no origin', { [CSRF_HEADER]: '1' }],
    ['other origin', { origin: 'https://evil.example', [CSRF_HEADER]: '1' }],
    ['same-site subdomain', { origin: APP, 'sec-fetch-site': 'same-site', [CSRF_HEADER]: '1' }],
    ['no custom header', { origin: APP }],
  ])('refuses a write with %s', (_label, headers) => {
    expect(checkSameOrigin('DELETE', h(headers), APP).ok).toBe(false);
  });
});
