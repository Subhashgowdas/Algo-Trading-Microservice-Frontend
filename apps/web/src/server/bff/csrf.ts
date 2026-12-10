/**
 * Cross-site request checks for state-changing BFF calls. The session cookie is SameSite=Lax,
 * which already stops cross-site POSTs in modern browsers; these checks hold even where it does
 * not (older browsers, same-site subdomains):
 * - Origin must be the app's own origin;
 * - a custom header must be present, which a plain HTML form or a simple cross-site request
 *   cannot set without a CORS preflight (and the BFF answers no preflights).
 */
export const CSRF_HEADER = 'x-algotrade-request';

export function checkSameOrigin(
  method: string,
  headers: Pick<Headers, 'get'>,
  appOrigin: string,
): { ok: true } | { ok: false; reason: string } {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return { ok: true };
  const origin = headers.get('origin');
  if (origin !== appOrigin) return { ok: false, reason: `origin ${origin ?? '(none)'}` };
  const site = headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin')
    return { ok: false, reason: `sec-fetch-site ${site}` };
  if (headers.get(CSRF_HEADER) !== '1') return { ok: false, reason: `missing ${CSRF_HEADER}` };
  return { ok: true };
}
