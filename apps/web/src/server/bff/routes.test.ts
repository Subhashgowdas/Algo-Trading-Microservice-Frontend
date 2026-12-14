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
