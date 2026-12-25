import { Geist, Geist_Mono } from 'next/font/google';

/**
 * The public pages' type face (home and sign-in pages): Geist, self-hosted by next/font so the
 * CSP holds. Put `brandFonts` on the element that has the `marketing` class.
 */
const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const brandFonts = `${geist.variable} ${geistMono.variable}`;
