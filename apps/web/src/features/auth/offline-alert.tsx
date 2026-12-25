'use client';

import { Alert } from '@algotrade/ui/alert';

import { useOnline } from './hooks';

/** Shown on every sign-in screen while the browser is offline (forms would only fail). */
export function OfflineAlert() {
  const online = useOnline();
  if (online) return null;
  return <Alert tone="warn">You&apos;re offline. Check your connection.</Alert>;
}
