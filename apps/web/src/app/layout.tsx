import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';

import './globals.css';
import { Providers } from './providers';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'AlgoTrade', template: '%s · AlgoTrade' },
  description: 'Algorithmic trading terminal',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#14161c',
  colorScheme: 'dark light',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading the request makes every page render per request, which the CSP nonce requires
  // (Next.js puts the nonce from the request's CSP header on its scripts).
  await headers();
  return (
    <html lang="en-IN" data-theme="dark" className={`${inter.variable} ${mono.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
