import { describe, expect, it } from 'vitest';

import { resolveRoute } from './routes';

describe('BFF route allowlist', () => {
  it('maps browser paths to upstream paths', () => {
    expect(resolveRoute('GET', ['brokers'])).toEqual({
      upstream: 'broker',
      path: '/api/v1/brokers',
    });
    expect(resolveRoute('PUT', ['broker-accounts', 'zerodha', 'credentials'])).toEqual({
      upstream: 'broker',
      path: '/api/v1/broker/accounts/zerodha/credentials',
    });
    expect(
      resolveRoute('DELETE', ['auth', 'sessions', '3f2504e0-4f89-41d3-9a0c-0305e82c3301']),
    ).toEqual({
      upstream: 'auth',
      path: '/api/auth/sessions/3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    });
  });

  it('refuses unlisted paths, including the token endpoints', () => {
    expect(resolveRoute('POST', ['auth', 'login'])).toBeNull();
    expect(resolveRoute('POST', ['auth', 'refresh'])).toBeNull();
    expect(resolveRoute('GET', ['internal', 'anything'])).toBeNull();
  });

  it('refuses traversal and smuggled separators', () => {
    expect(resolveRoute('GET', ['broker-accounts', '..', 'login-url'])).toBeNull();
    expect(resolveRoute('GET', ['broker-accounts', 'a/b', 'login-url'])).toBeNull();
    expect(resolveRoute('GET', ['broker-accounts', 'a%2f', 'login-url'])).toBeNull();
    expect(resolveRoute('DELETE', ['auth', 'sessions', 'not-a-uuid'])).toBeNull();
  });

  it('maps the instrument list to order-service', () => {
    expect(resolveRoute('GET', ['instruments', 'search'])).toEqual({
      upstream: 'order',
      path: '/api/instruments/search',
    });
    expect(resolveRoute('GET', ['instruments', 'status'])).toEqual({
      upstream: 'order',
      path: '/api/instruments/status',
    });
    expect(resolveRoute('POST', ['instruments', 'refresh'])).toEqual({
      upstream: 'order',
      path: '/api/instruments/refresh',
    });
    expect(resolveRoute('GET', ['instruments', 'other'])).toBeNull();
  });

  it('maps trading settings to order-service', () => {
    expect(resolveRoute('PUT', ['trading-settings', 'risk.perTrade.percent'])).toEqual({
      upstream: 'order',
      path: '/api/settings/me/risk.perTrade.percent',
    });
    expect(resolveRoute('GET', ['trading-settings', 'history'])).toEqual({
      upstream: 'order',
      path: '/api/settings/me/history',
    });
    expect(
      resolveRoute('PUT', ['admin', 'trading-settings', 'risk.dailyLoss.percent', 'overridable']),
    ).toEqual({
      upstream: 'order',
      path: '/api/admin/settings/risk.dailyLoss.percent/overridable',
    });
    expect(resolveRoute('PUT', ['trading-settings', 'risk'])).toBeNull();
    expect(resolveRoute('PUT', ['trading-settings', 'risk..percent'])).toBeNull();
    expect(resolveRoute('POST', ['trading-settings', 'risk.perTrade.percent'])).toBe('method');
  });

  it('maps the workspace prices and watchlists to order-service', () => {
    expect(resolveRoute('GET', ['market', 'quotes'])).toEqual({
      upstream: 'order',
      path: '/api/market/quotes',
    });
    expect(resolveRoute('GET', ['market', 'indices'])).toEqual({
      upstream: 'order',
      path: '/api/market/indices',
    });
    expect(resolveRoute('POST', ['watchlists', '3', 'items'])).toEqual({
      upstream: 'order',
      path: '/api/watchlists/3/items',
    });
    expect(resolveRoute('DELETE', ['watchlists', '3', 'items'])).toEqual({
      upstream: 'order',
      path: '/api/watchlists/3/items',
    });
    expect(resolveRoute('PUT', ['watchlists', '5', 'order'])).toEqual({
      upstream: 'order',
      path: '/api/watchlists/5/order',
    });
    expect(resolveRoute('POST', ['watchlists', '6', 'items'])).toBeNull();
  });

  it('maps trade plans and the paper broker to order-service', () => {
    expect(resolveRoute('POST', ['trading', 'plans', 'check'])).toEqual({
      upstream: 'order',
      path: '/api/trading/plans/check',
    });
    expect(resolveRoute('POST', ['trading', 'plans', '42', 'exit'])).toEqual({
      upstream: 'order',
      path: '/api/trading/plans/42/exit',
    });
    expect(resolveRoute('POST', ['trading', 'plans', '42', 'change'])).toEqual({
      upstream: 'order',
      path: '/api/trading/plans/42/change',
    });
    expect(resolveRoute('GET', ['trading', 'plans', '42', 'change'])).toBe('method');
    expect(resolveRoute('POST', ['trading', 'plans', '42', 'convert'])).toEqual({
      upstream: 'order',
      path: '/api/trading/plans/42/convert',
    });
    expect(resolveRoute('GET', ['trading', 'positions'])).toEqual({
      upstream: 'order',
      path: '/api/trading/positions',
    });
    expect(resolveRoute('GET', ['trading', 'holdings'])).toEqual({
      upstream: 'order',
      path: '/api/trading/holdings',
    });
    expect(resolveRoute('POST', ['trading', 'positions'])).toBe('method');
    expect(resolveRoute('GET', ['trading', 'baskets'])).toEqual({
      upstream: 'order',
      path: '/api/trading/baskets',
    });
    expect(resolveRoute('PUT', ['trading', 'baskets', '9'])).toEqual({
      upstream: 'order',
      path: '/api/trading/baskets/9',
    });
    expect(resolveRoute('DELETE', ['trading', 'baskets', '9'])).toEqual({
      upstream: 'order',
      path: '/api/trading/baskets/9',
    });
    expect(resolveRoute('POST', ['trading', 'baskets', '9', 'place'])).toEqual({
      upstream: 'order',
      path: '/api/trading/baskets/9/place',
    });
    expect(resolveRoute('POST', ['trading', 'baskets', '9', 'check'])).toEqual({
      upstream: 'order',
      path: '/api/trading/baskets/9/check',
    });
    expect(resolveRoute('POST', ['trading', 'baskets', '9', 'run'])).toBeNull();
    expect(resolveRoute('GET', ['trading', 'plans', '42', 'events'])).toEqual({
      upstream: 'order',
      path: '/api/trading/plans/42/events',
    });
    expect(resolveRoute('PUT', ['paper', 'prices'])).toEqual({
      upstream: 'order',
      path: '/api/paper/prices',
    });
    expect(resolveRoute('GET', ['trading', 'plans', 'abc'])).toBeNull();
    expect(resolveRoute('DELETE', ['trading', 'plans', '42'])).toBe('method');
    expect(resolveRoute('GET', ['paper', 'account'])).toBe('method');
  });

  it('maps the brokers on offer to order-service, read-only', () => {
    expect(resolveRoute('GET', ['trading', 'brokers'])).toEqual({
      upstream: 'order',
      path: '/api/trading/brokers',
    });
    expect(resolveRoute('POST', ['trading', 'brokers'])).toBe('method');
    expect(resolveRoute('GET', ['trading', 'brokers', 'ZERODHA', 'choices'])).toEqual({
      upstream: 'order',
      path: '/api/trading/brokers/ZERODHA/choices',
    });
    expect(resolveRoute('POST', ['trading', 'brokers', 'ZERODHA', 'choices'])).toBe('method');
    expect(resolveRoute('GET', ['trading', 'brokers', '..', 'choices'])).toBeNull();
  });

  it('maps the journal check and both kill switches to order-service', () => {
    expect(resolveRoute('GET', ['trading', 'plans', '42', 'journal-check'])).toEqual({
      upstream: 'order',
      path: '/api/trading/plans/42/journal-check',
    });
    for (const method of ['GET', 'POST', 'DELETE']) {
      expect(resolveRoute(method, ['trading', 'kill-switch'])).toEqual({
        upstream: 'order',
        path: '/api/trading/kill-switch',
      });
      expect(resolveRoute(method, ['admin', 'trading', 'kill-switch'])).toEqual({
        upstream: 'order',
        path: '/api/admin/trading/kill-switch',
      });
    }
    expect(resolveRoute('PUT', ['trading', 'kill-switch'])).toBe('method');
    expect(resolveRoute('POST', ['trading', 'plans', '42', 'journal-check'])).toBe('method');
  });

  it('tells a wrong method apart from an unknown path', () => {
    expect(resolveRoute('DELETE', ['brokers'])).toBe('method');
  });
});

describe('broker catalogue admin routes', () => {
  it('maps the admin API', () => {
    expect(resolveRoute('POST', ['admin', 'brokers', 'validate'])).toEqual({
      upstream: 'broker',
      path: '/api/v1/admin/brokers/validate',
    });
    expect(
      resolveRoute('POST', ['admin', 'brokers', 'ZERODHA', 'history', '3', 'republish']),
    ).toEqual({
      upstream: 'broker',
      path: '/api/v1/admin/brokers/ZERODHA/history/3/republish',
    });
  });

  it('refuses a version that is not a number', () => {
    expect(resolveRoute('GET', ['admin', 'brokers', 'ZERODHA', 'history', 'latest'])).toBeNull();
  });
});

describe('roles admin routes', () => {
  it('maps the roles API to auth-service', () => {
    expect(resolveRoute('PUT', ['admin', 'roles', 'ROLE_TRADER'])).toEqual({
      upstream: 'auth',
      path: '/api/admin/roles/ROLE_TRADER',
    });
    expect(resolveRoute('PUT', ['admin', 'users', '42', 'roles'])).toEqual({
      upstream: 'auth',
      path: '/api/admin/users/42/roles',
    });
  });

  it('refuses role codes and user ids of the wrong shape', () => {
    expect(resolveRoute('DELETE', ['admin', 'roles', 'role_trader'])).toBeNull();
    expect(resolveRoute('PUT', ['admin', 'users', 'me', 'roles'])).toBeNull();
  });
});
