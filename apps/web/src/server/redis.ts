import 'server-only';

import Redis from 'ioredis';

import { serverEnv } from './env';

/** One Redis connection per server process (kept across hot reloads in development). */
const globalForRedis = globalThis as unknown as { __algotradeRedis?: Redis };

export function redis(): Redis {
  globalForRedis.__algotradeRedis ??= new Redis(serverEnv().redisUrl, {
    lazyConnect: false,
    maxRetriesPerRequest: 2,
    enableAutoPipelining: true,
    connectionName: 'algotrade-web',
  });
  return globalForRedis.__algotradeRedis;
}
