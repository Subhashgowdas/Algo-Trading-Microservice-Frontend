import 'server-only';

import type { WebSession } from './store';

/**
 * What the user's access token allows (its `scope` claim). The token came from auth-service over a
 * trusted channel and the backend verifies it on every call, so reading it here is only for
 * showing or hiding screens: never a security decision on its own.
 */
export function scopesOf(session: Pick<WebSession, 'accessToken'>): Set<string> {
  try {
    const payload = session.accessToken.split('.')[1];
    if (!payload) return new Set();
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      scope?: unknown;
    };
    return new Set(typeof claims.scope === 'string' ? claims.scope.split(' ') : []);
  } catch {
    return new Set();
  }
}

/** Runs the broker catalogue (permission broker:admin, from any of the user's roles). */
export function isBrokerAdmin(session: Pick<WebSession, 'accessToken'>): boolean {
  return scopesOf(session).has('broker:admin');
}

/** Sets the platform's trading defaults (permission settings:defaults). */
export function canManageTradingDefaults(session: Pick<WebSession, 'accessToken'>): boolean {
  return scopesOf(session).has('settings:defaults');
}

/** Sets their own trading rules on top of the defaults (permission settings:own). */
export function canSetOwnTradingSettings(session: Pick<WebSession, 'accessToken'>): boolean {
  return scopesOf(session).has('settings:own');
}

/** Plans and places trades, paper ones included (permission broker:trade). */
export function canPlaceOrders(session: Pick<WebSession, 'accessToken'>): boolean {
  return scopesOf(session).has('broker:trade');
}

/** Creates roles and assigns them (permission roles:manage, from any of the user's roles). */
export function canManageRoles(session: Pick<WebSession, 'accessToken'>): boolean {
  return scopesOf(session).has('roles:manage');
}
