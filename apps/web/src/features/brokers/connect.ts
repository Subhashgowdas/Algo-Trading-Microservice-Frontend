'use client';

import type { BrokerLoginUrl } from '@algotrade/api-client';

import { bff } from '@/lib/bff';

/**
 * Broker login in a popup, so the trading screen behind it keeps its state.
 *
 * The popup is opened synchronously in the click (otherwise popup blockers stop it), then sent to
 * the broker's login page. The broker redirects to /<BROKER>/callback in that same window; the
 * callback page completes the session and tells every tab of this app over a BroadcastChannel.
 * Without a popup (blocked, or a phone) the whole page goes to the broker and comes back.
 */
export const BROKER_CHANNEL = 'algotrade-broker';
/** Set in the popup's sessionStorage; it survives the trip through the broker's pages. */
export const POPUP_FLAG = 'algotrade:broker-popup';

export type BrokerMessage =
  { type: 'connected'; broker: string } | { type: 'failed'; broker: string; message: string };

export async function startBrokerLogin(broker: string): Promise<void> {
  const popup = openPopup();
  try {
    const { loginUrl } = await bff<BrokerLoginUrl>(
      `broker-accounts/${encodeURIComponent(broker)}/login-url`,
    );
    if (!loginUrl || !/^https:\/\//.test(loginUrl))
      throw new Error('The broker returned no login address.');
    if (popup && !popup.closed) {
      popup.location.href = loginUrl;
      popup.focus();
    } else {
      window.location.assign(loginUrl);
    }
  } catch (error) {
    popup?.close();
    throw error;
  }
}

function openPopup(): Window | null {
  const width = 520;
  const height = 720;
  const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2);
  const popup = window.open(
    'about:blank',
    'algotrade-broker-login',
    `popup,width=${width},height=${height},left=${left},top=${top}`,
  );
  if (!popup) return null;
  try {
    popup.sessionStorage.setItem(POPUP_FLAG, '1');
    popup.document.title = 'Connecting to your broker…';
  } catch {
    // not same-origin (should not happen for about:blank); the callback then just redirects
  }
  return popup;
}

/** Listens for results from the callback page in any tab. Returns the unsubscribe function. */
export function onBrokerMessage(listener: (message: BrokerMessage) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  const channel = new BroadcastChannel(BROKER_CHANNEL);
  channel.onmessage = (event: MessageEvent<BrokerMessage>) => listener(event.data);
  return () => channel.close();
}

export function postBrokerMessage(message: BrokerMessage): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(BROKER_CHANNEL);
  channel.postMessage(message);
  channel.close();
}
