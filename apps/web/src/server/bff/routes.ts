/**
 * What the browser may reach through the BFF, and where it goes. Anything not listed is a 404:
 * new backend endpoints are exposed on purpose, not by accident.
 */
export type Upstream = 'auth' | 'broker';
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
