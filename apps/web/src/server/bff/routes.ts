/**
 * What the browser may reach through the BFF, and where it goes. Anything not listed is a 404:
 * new backend endpoints are exposed on purpose, not by accident.
 */
export type Upstream = 'auth' | 'broker' | 'order';
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RouteRule {
  method: Method;
  pattern: RegExp;
  upstream: Upstream;
  /** Upstream path from the captured groups. */
  to: (...groups: string[]) => string;
}

const UUID = '([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})';
const BROKER = '([A-Za-z0-9_-]{1,32})';
const VERSION = '([0-9]{1,9})';
const ROLE = '(ROLE_[A-Z][A-Z0-9_]{1,44})';
const USER_ID = '([0-9]{1,18})';
/** A trading setting key, e.g. risk.perTrade.percent (order-service setting_definitions). */
const SETTING = '([a-z][a-zA-Z0-9]{0,39}(?:\\.[a-z][a-zA-Z0-9]{0,39}){1,4})';
/** A trade plan id (order-service trade_plans.id). */
const PLAN_ID = '([0-9]{1,18})';

const RULES: RouteRule[] = [
  { method: 'GET', pattern: /^users\/me$/, upstream: 'auth', to: () => '/api/users/me' },
  { method: 'GET', pattern: /^auth\/sessions$/, upstream: 'auth', to: () => '/api/auth/sessions' },
  {
    method: 'DELETE',
    pattern: new RegExp(`^auth/sessions/${UUID}$`),
    upstream: 'auth',
    to: (id) => `/api/auth/sessions/${id}`,
  },
  { method: 'GET', pattern: /^brokers$/, upstream: 'broker', to: () => '/api/v1/brokers' },
  {
    method: 'GET',
    pattern: /^broker-accounts$/,
    upstream: 'broker',
    to: () => '/api/v1/broker/accounts',
  },
  {
    method: 'PUT',
    pattern: new RegExp(`^broker-accounts/${BROKER}/credentials$`),
    upstream: 'broker',
    to: (b) => `/api/v1/broker/accounts/${b}/credentials`,
  },
  {
    method: 'DELETE',
    pattern: new RegExp(`^broker-accounts/${BROKER}$`),
    upstream: 'broker',
    to: (b) => `/api/v1/broker/accounts/${b}`,
  },
  {
    method: 'GET',
    pattern: new RegExp(`^broker-accounts/${BROKER}/login-url$`),
    upstream: 'broker',
    to: (b) => `/api/v1/broker/accounts/${b}/login-url`,
  },
  {
    method: 'POST',
    pattern: new RegExp(`^broker-accounts/${BROKER}/session$`),
    upstream: 'broker',
    to: (b) => `/api/v1/broker/accounts/${b}/session`,
  },
  {
    method: 'DELETE',
    pattern: new RegExp(`^broker-accounts/${BROKER}/session$`),
    upstream: 'broker',
    to: (b) => `/api/v1/broker/accounts/${b}/session`,
  },
  // Broker catalogue admin (broker-service requires scope broker:admin on all of these).
  {
    method: 'GET',
    pattern: /^admin\/brokers$/,
    upstream: 'broker',
    to: () => '/api/v1/admin/brokers',
  },
  {
    method: 'POST',
    pattern: /^admin\/brokers\/validate$/,
    upstream: 'broker',
    to: () => '/api/v1/admin/brokers/validate',
  },
  {
    method: 'GET',
    pattern: new RegExp(`^admin/brokers/${BROKER}$`),
    upstream: 'broker',
    to: (b) => `/api/v1/admin/brokers/${b}`,
  },
  {
    method: 'POST',
    pattern: new RegExp(`^admin/brokers/${BROKER}/publish$`),
    upstream: 'broker',
    to: (b) => `/api/v1/admin/brokers/${b}/publish`,
  },
  {
    method: 'GET',
    pattern: new RegExp(`^admin/brokers/${BROKER}/history$`),
    upstream: 'broker',
    to: (b) => `/api/v1/admin/brokers/${b}/history`,
  },
  {
    method: 'GET',
    pattern: new RegExp(`^admin/brokers/${BROKER}/history/${VERSION}$`),
    upstream: 'broker',
    to: (b, v) => `/api/v1/admin/brokers/${b}/history/${v}`,
  },
  {
    method: 'POST',
    pattern: new RegExp(`^admin/brokers/${BROKER}/history/${VERSION}/republish$`),
    upstream: 'broker',
    to: (b, v) => `/api/v1/admin/brokers/${b}/history/${v}/republish`,
  },
  // Roles admin (auth-service requires scope roles:manage on all of these).
  {
    method: 'GET',
    pattern: /^admin\/permissions$/,
    upstream: 'auth',
    to: () => '/api/admin/permissions',
  },
  { method: 'GET', pattern: /^admin\/roles$/, upstream: 'auth', to: () => '/api/admin/roles' },
  { method: 'POST', pattern: /^admin\/roles$/, upstream: 'auth', to: () => '/api/admin/roles' },
  {
    method: 'PUT',
    pattern: new RegExp(`^admin/roles/${ROLE}$`),
    upstream: 'auth',
    to: (r) => `/api/admin/roles/${r}`,
  },
  {
    method: 'DELETE',
    pattern: new RegExp(`^admin/roles/${ROLE}$`),
    upstream: 'auth',
    to: (r) => `/api/admin/roles/${r}`,
  },
  // ?email= is passed through by the proxy with the query string.
  { method: 'GET', pattern: /^admin\/users$/, upstream: 'auth', to: () => '/api/admin/users' },
  {
    method: 'PUT',
    pattern: new RegExp(`^admin/users/${USER_ID}/roles$`),
    upstream: 'auth',
    to: (id) => `/api/admin/users/${id}/roles`,
  },
  // Trading settings (order-service). Reading needs a session; changing needs settings:own.
  // ?brokers= and ?scope= are passed through by the proxy with the query string.
  {
    method: 'GET',
    pattern: /^trading-settings$/,
    upstream: 'order',
    to: () => '/api/settings/me',
  },
  {
    method: 'GET',
    pattern: /^trading-settings\/history$/,
    upstream: 'order',
    to: () => '/api/settings/me/history',
  },
  {
    method: 'PUT',
    pattern: new RegExp(`^trading-settings/${SETTING}$`),
    upstream: 'order',
    to: (k) => `/api/settings/me/${k}`,
  },
  {
    method: 'DELETE',
    pattern: new RegExp(`^trading-settings/${SETTING}$`),
    upstream: 'order',
    to: (k) => `/api/settings/me/${k}`,
  },
  // Platform trading defaults (order-service requires scope settings:defaults on all of these).
  {
    method: 'GET',
    pattern: /^admin\/trading-settings$/,
    upstream: 'order',
    to: () => '/api/admin/settings',
  },
  {
    method: 'GET',
    pattern: /^admin\/trading-settings\/history$/,
    upstream: 'order',
    to: () => '/api/admin/settings/history',
  },
  {
    method: 'PUT',
    pattern: new RegExp(`^admin/trading-settings/${SETTING}$`),
    upstream: 'order',
    to: (k) => `/api/admin/settings/${k}`,
  },
  {
    method: 'DELETE',
    pattern: new RegExp(`^admin/trading-settings/${SETTING}$`),
    upstream: 'order',
    to: (k) => `/api/admin/settings/${k}`,
  },
  {
    method: 'PUT',
    pattern: new RegExp(`^admin/trading-settings/${SETTING}/overridable$`),
    upstream: 'order',
    to: (k) => `/api/admin/settings/${k}/overridable`,
  },
  // Trade plans and the paper broker (order-service). Reading needs broker:read, the rest broker:trade.
  // ?view= is passed through by the proxy with the query string.
  {
    method: 'POST',
    pattern: /^trading\/plans\/check$/,
    upstream: 'order',
    to: () => '/api/trading/plans/check',
  },
  { method: 'GET', pattern: /^trading\/plans$/, upstream: 'order', to: () => '/api/trading/plans' },
  {
    method: 'POST',
    pattern: /^trading\/plans$/,
    upstream: 'order',
    to: () => '/api/trading/plans',
  },
  {
    method: 'GET',
    pattern: new RegExp(`^trading/plans/${PLAN_ID}$`),
    upstream: 'order',
    to: (id) => `/api/trading/plans/${id}`,
  },
  {
    method: 'GET',
    pattern: new RegExp(`^trading/plans/${PLAN_ID}/events$`),
    upstream: 'order',
    to: (id) => `/api/trading/plans/${id}/events`,
  },
  {
    method: 'POST',
    pattern: new RegExp(`^trading/plans/${PLAN_ID}/exit$`),
    upstream: 'order',
    to: (id) => `/api/trading/plans/${id}/exit`,
  },
  {
    method: 'POST',
    pattern: new RegExp(`^trading/plans/${PLAN_ID}/cancel$`),
    upstream: 'order',
    to: (id) => `/api/trading/plans/${id}/cancel`,
  },
  // Where plans can go: PAPER, then the live brokers order-service has switched on.
  {
    method: 'GET',
    pattern: /^trading\/brokers$/,
    upstream: 'order',
    to: () => '/api/trading/brokers',
  },
  // ?broker= (PAPER or a live broker) is passed through by the proxy with the query string.
  {
    method: 'GET',
    pattern: /^trading\/status$/,
    upstream: 'order',
    to: () => '/api/trading/status',
  },
  { method: 'GET', pattern: /^paper\/prices$/, upstream: 'order', to: () => '/api/paper/prices' },
  { method: 'PUT', pattern: /^paper\/prices$/, upstream: 'order', to: () => '/api/paper/prices' },
  { method: 'PUT', pattern: /^paper\/account$/, upstream: 'order', to: () => '/api/paper/account' },
  {
    method: 'GET',
    pattern: new RegExp(`^trading/plans/${PLAN_ID}/journal-check$`),
    upstream: 'order',
    to: (id) => `/api/trading/plans/${id}/journal-check`,
  },
  // The trader's own kill switch: on at once; off at once, or from the next day with pre-commitment.
  ...(['GET', 'POST', 'DELETE'] as const).map((method) => ({
    method,
    pattern: /^trading\/kill-switch$/,
    upstream: 'order' as const,
    to: () => '/api/trading/kill-switch',
  })),
  // The platform kill switch (settings:defaults): stops new entries for everyone.
  ...(['GET', 'POST', 'DELETE'] as const).map((method) => ({
    method,
    pattern: /^admin\/trading\/kill-switch$/,
    upstream: 'order' as const,
    to: () => '/api/admin/trading/kill-switch',
  })),
];

export interface ResolvedRoute {
  upstream: Upstream;
  path: string;
}

/** Null: unknown path. 'method': known path, other method (405). */
export function resolveRoute(method: string, segments: string[]): ResolvedRoute | null | 'method' {
  // Decoded segments must not smuggle separators or dot-segments into the upstream path.
  if (segments.some((s) => s === '' || s === '.' || s === '..' || /[/\\?#%]/.test(s))) return null;
  const path = segments.join('/');
  let pathMatched = false;
  for (const rule of RULES) {
    const match = rule.pattern.exec(path);
    if (!match) continue;
    pathMatched = true;
    if (rule.method === method) {
      return { upstream: rule.upstream, path: rule.to(...match.slice(1)) };
    }
  }
  return pathMatched ? 'method' : null;
}
