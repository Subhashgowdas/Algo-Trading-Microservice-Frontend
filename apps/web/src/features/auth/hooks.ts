'use client';

import { useSyncExternalStore } from 'react';

/**
 * Small browser-state hooks for the sign-in pages. Both render a fixed server value first, so the
 * server HTML and the first client render match (no hydration warning).
 */

function subscribeSeconds(onChange: () => void) {
  const timer = setInterval(onChange, 1000);
  return () => clearInterval(timer);
}
const nowSeconds = () => Math.floor(Date.now() / 1000);
const noTime = () => null;

/** The current time in whole seconds (epoch), ticking once a second; null on the server. */
export function useNowSeconds(): number | null {
  return useSyncExternalStore(subscribeSeconds, nowSeconds, noTime);
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** False while the browser reports no network. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}
