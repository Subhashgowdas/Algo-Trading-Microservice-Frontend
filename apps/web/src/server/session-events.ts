import 'server-only';

import type Redis from 'ioredis';

import { redis } from './redis';

/**
 * Broker session events from broker-service (Redis channel `algotrade:session:events`), fanned out
 * to the open browser streams of each user. One Redis subscription per server process, however
 * many users are connected.
 */
export const SESSION_EVENTS_CHANNEL = 'algotrade:session:events';

export type SessionEventType =
  'SESSION_LIVE' | 'SESSION_EXPIRING' | 'SESSION_EXPIRED' | 'SESSION_ENDED';

export interface SessionEvent {
  type: SessionEventType;
  brokerCode: string;
  expiresAt?: string;
  minutesLeft?: number;
}

type Listener = (event: SessionEvent) => void;

interface Hub {
  subscriber: Redis;
  listeners: Map<number, Set<Listener>>;
}

const globalForHub = globalThis as unknown as { __algotradeSessionEvents?: Hub };

const TYPES = new Set<string>([
  'SESSION_LIVE',
  'SESSION_EXPIRING',
  'SESSION_EXPIRED',
  'SESSION_ENDED',
]);

/** Parses a message from broker-service; null if it is not a well-formed session event. */
export function parseSessionEvent(raw: string): { userId: number; event: SessionEvent } | null {
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const { type, userId, brokerCode, expiresAt, minutesLeft } = data;
    if (typeof type !== 'string' || !TYPES.has(type)) return null;
    if (typeof userId !== 'number' || typeof brokerCode !== 'string') return null;
    return {
      userId,
      event: {
        type: type as SessionEventType,
        brokerCode,
        ...(typeof expiresAt === 'string' ? { expiresAt } : {}),
        ...(typeof minutesLeft === 'number' ? { minutesLeft } : {}),
      },
    };
  } catch {
    return null;
  }
}

function hub(): Hub {
  if (!globalForHub.__algotradeSessionEvents) {
    const subscriber = redis().duplicate({ connectionName: 'algotrade-web-events' });
    const listeners = new Map<number, Set<Listener>>();
    subscriber.on('message', (_channel: string, raw: string) => {
      const parsed = parseSessionEvent(raw);
      if (!parsed) return;
      listeners.get(parsed.userId)?.forEach((listener) => listener(parsed.event));
    });
    subscriber.on('error', (error: Error) => {
      console.warn(`Session events: Redis ${error.message}; reconnecting`);
    });
    void subscriber.subscribe(SESSION_EVENTS_CHANNEL).catch((error: unknown) => {
      console.warn('Session events: subscribe failed; ioredis retries on reconnect', error);
    });
    globalForHub.__algotradeSessionEvents = { subscriber, listeners };
  }
  return globalForHub.__algotradeSessionEvents;
}

/** Calls `listener` for this user's events until the returned function is called. */
export function onSessionEvents(userId: number, listener: Listener): () => void {
  const { listeners } = hub();
  let set = listeners.get(userId);
  if (!set) {
    set = new Set();
    listeners.set(userId, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(userId);
  };
}
