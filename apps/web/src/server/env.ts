import 'server-only';

import { z } from 'zod';

/**
 * Server configuration, validated once on first use (not at import, so `next build` runs without
 * secrets). Values come from the environment; locally from apps/web/.env.local (git-ignored, see
 * .env.example).
 */
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    /** The address users open, e.g. https://app.example.com. State-changing requests must come from it. */
    APP_ORIGIN: z.url().default('http://localhost:3000'),
    AUTH_SERVICE_URL: z.url().default('http://localhost:8081'),
    BROKER_SERVICE_URL: z.url().default('http://localhost:8082'),
    ORDER_SERVICE_URL: z.url().default('http://localhost:8083'),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
    /** 32 random bytes, base64: `openssl rand -base64 32`. Encrypts session data in Redis. */
    SESSION_ENCRYPTION_KEY: z.string().optional(),
    /** Secure cookies (HTTPS only). Default: on in production. */
    COOKIE_SECURE: z.enum(['true', 'false']).optional(),
    /** Sign out after this much inactivity. */
    SESSION_IDLE_TIMEOUT_SECONDS: z.coerce
      .number()
      .int()
      .min(300)
      .default(8 * 60 * 60),
    /** Never longer than the refresh token (auth-service: 7 days). */
    SESSION_MAX_AGE_SECONDS: z.coerce
      .number()
      .int()
      .min(3600)
      .default(7 * 24 * 60 * 60),
    /** Upstream request timeout. */
    UPSTREAM_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15_000),
  })
  .transform((env, ctx) => {
    const production = env.NODE_ENV === 'production';
    const cookieSecure = env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : production;
    let key: Buffer | undefined;
    if (env.SESSION_ENCRYPTION_KEY) {
      key = Buffer.from(env.SESSION_ENCRYPTION_KEY, 'base64');
      if (key.length !== 32) {
        ctx.addIssue({
          code: 'custom',
          path: ['SESSION_ENCRYPTION_KEY'],
          message: 'must be 32 bytes, base64 (openssl rand -base64 32)',
        });
      }
    } else if (production) {
      ctx.addIssue({
        code: 'custom',
        path: ['SESSION_ENCRYPTION_KEY'],
        message: 'is required in production (openssl rand -base64 32)',
      });
    }
    return {
      production,
      appOrigin: new URL(env.APP_ORIGIN).origin,
      authServiceUrl: env.AUTH_SERVICE_URL.replace(/\/$/, ''),
      brokerServiceUrl: env.BROKER_SERVICE_URL.replace(/\/$/, ''),
      orderServiceUrl: env.ORDER_SERVICE_URL.replace(/\/$/, ''),
      redisUrl: env.REDIS_URL,
      sessionKey: key,
      cookieSecure,
      /** `__Host-` needs Secure: the browser then rejects any subdomain or path override. */
      sessionCookieName: cookieSecure ? '__Host-at_session' : 'at_session',
      idleTimeoutSeconds: env.SESSION_IDLE_TIMEOUT_SECONDS,
      maxAgeSeconds: env.SESSION_MAX_AGE_SECONDS,
      upstreamTimeoutMs: env.UPSTREAM_TIMEOUT_MS,
    };
  });

export type ServerEnv = z.output<typeof schema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const problems = parsed.error.issues
        .map((i) => `${i.path.join('.')} ${i.message}`)
        .join('; ');
      throw new Error(`Invalid server configuration: ${problems}`);
    }
    cached = parsed.data;
  }
  return cached;
}
