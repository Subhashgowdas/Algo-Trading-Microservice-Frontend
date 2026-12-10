import { type NextRequest, NextResponse } from 'next/server';

/**
 * Runs before every page request:
 * 1. A Content-Security-Policy with a fresh nonce: only scripts the server rendered with that nonce
 *    (and what they load) can run, which blunts most XSS. Next.js adds the nonce to its own scripts.
 * 2. A quick sign-in gate for /app: no session cookie, straight to /login. The real check (is the
 *    session valid?) happens on the server when the page reads the session.
 */
const SESSION_COOKIES = ['__Host-at_session', 'at_session'];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/app' || pathname.startsWith('/app/')) {
    const hasCookie = SESSION_COOKIES.some((name) => request.cookies.has(name));
    if (!hasCookie) {
      const login = new URL('/login', request.url);
      login.searchParams.set('next', `${pathname}${search}`);
      return NextResponse.redirect(login);
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = contentSecurityPolicy(nonce, process.env.NODE_ENV !== 'production');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('content-security-policy', csp);
  return response;
}

export function contentSecurityPolicy(nonce: string, dev: boolean): string {
  return [
    `default-src 'self'`,
    // 'strict-dynamic': scripts loaded by a trusted script are trusted; hosts are ignored.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? ` 'unsafe-eval'` : ''}`,
    // Inline style attributes (Radix positioning) are allowed; style injection cannot run code.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self'${dev ? ' ws://localhost:* http://localhost:*' : ''}`,
    `frame-src 'none'`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    `base-uri 'none'`,
    `object-src 'none'`,
    `worker-src 'self' blob:`,
    `manifest-src 'self'`,
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

export const config = {
  matcher: [
    {
      // Pages only: not the BFF, not static files, not prefetches (they get a nonce on the real request).
      source: '/((?!api/|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
