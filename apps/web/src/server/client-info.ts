import 'server-only';

import { headers } from 'next/headers';

/**
 * The browser's details, forwarded to auth-service on login and refresh (Sessions page) and used
 * for its per-IP rate limits. auth-service trusts X-Forwarded-For only from private addresses,
 * i.e. from this server.
 */
export interface ClientInfo {
  userAgent: string | undefined;
  ip: string | undefined;
}

export async function clientInfo(): Promise<ClientInfo> {
  const h = await headers();
  return { userAgent: h.get('user-agent') ?? undefined, ip: clientIp(h) };
}

/**
 * The left-most X-Forwarded-For entry is the browser as seen by the first proxy (CloudFront/ALB
 * in production). Locally there is no proxy: the address is unknown and auth-service sees this
 * server's address instead.
 */
export function clientIp(h: Pick<Headers, 'get'>): string | undefined {
  const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded && /^[0-9a-fA-F:.]{2,45}$/.test(forwarded)) return forwarded;
  const real = h.get('x-real-ip')?.trim();
  if (real && /^[0-9a-fA-F:.]{2,45}$/.test(real)) return real;
  return undefined;
}

export function forwardHeaders(client: ClientInfo): Record<string, string> {
  const out: Record<string, string> = {};
  if (client.userAgent) out['user-agent'] = client.userAgent.slice(0, 512);
  if (client.ip) out['x-forwarded-for'] = client.ip;
  return out;
}
