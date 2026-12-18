import type { BrokerAccountView, SessionState } from '@algotrade/api-client';

import { minutesLeft } from '@/lib/broker-session';
import { formatDateTime, formatTime } from '@/lib/format';

export type Tone = 'up' | 'warn' | 'down' | 'neutral';

/** How each session state looks: one place, so the header, cards and overview agree. */
export const STATE_DISPLAY: Record<SessionState, { label: string; tone: Tone }> = {
  LIVE: { label: 'Live', tone: 'up' },
  EXPIRING_SOON: { label: 'Ending soon', tone: 'warn' },
  EXPIRED: { label: 'Expired', tone: 'down' },
  NOT_CONNECTED: { label: 'Not connected', tone: 'neutral' },
};

/** One line under the broker's name. */
export function stateDetail(account: BrokerAccountView, state: SessionState, now: number): string {
  switch (state) {
    case 'LIVE':
      return `Connected · session ends at ${formatTime(account.sessionExpiresAt)}`;
    case 'EXPIRING_SOON': {
      const left = minutesLeft(account, now) ?? 0;
      return `Session ends in ${left} min (${formatTime(account.sessionExpiresAt)})`;
    }
    case 'EXPIRED':
      return account.sessionExpiresAt
        ? `Session expired ${formatDateTime(account.sessionExpiresAt)} · log in for today`
        : 'Session expired · log in for today';
    case 'NOT_CONNECTED':
      return 'Never connected · log in at the broker to finish setup';
  }
}

/** Tailwind classes per tone, for dots and text. */
export const TONE_TEXT: Record<Tone, string> = {
  up: 'text-up',
  warn: 'text-warn',
  down: 'text-down',
  neutral: 'text-fg-muted',
};
export const TONE_DOT: Record<Tone, string> = {
  up: 'bg-up',
  warn: 'bg-warn',
  down: 'bg-down',
  neutral: 'bg-fg-subtle',
};
