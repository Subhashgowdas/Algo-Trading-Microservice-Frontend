import path from 'node:path';

import type { NextConfig } from 'next';

const production = process.env.NODE_ENV === 'production';

/** Headers for every response. The Content-Security-Policy is per request (nonce): see src/proxy.ts. */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  },
  // Pop-ups (the broker login) keep a link to this window; nothing else shares the browsing context.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  ...(production
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
    : []),
];

const config: NextConfig = {
  reactStrictMode: true,
  reactCompiler: true,
  typedRoutes: true,
  poweredByHeader: false,
  devIndicators: false, // the floating Next.js button in development
  // Next.js logs every Server Action call with its arguments in development: that would print
  // passwords and codes from the sign-in forms to the terminal.
  logging: { serverFunctions: false },
  output: 'standalone',
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  transpilePackages: ['@algotrade/ui', '@algotrade/domain', '@algotrade/api-client'],
  serverExternalPackages: ['ioredis'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Sign-up and password reset moved (old links in emails and bookmarks keep working).
  async redirects() {
    return [
      { source: '/register', destination: '/signup', permanent: true },
      { source: '/reset-password', destination: '/forgot-password', permanent: true },
    ];
  },
};

export default config;
