import { cn } from '@algotrade/ui/cn';
import type { Viewport } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { AuthAside } from '@/features/auth/auth-aside';
import { brandFonts } from '@/features/brand/fonts';
import { Logo } from '@/features/brand/logo';

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfd' },
    { media: '(prefers-color-scheme: dark)', color: '#07090e' },
  ],
};

/**
 * Sign-in, sign-up and password reset (AUTH_SPEC.md): the brand panel on the left from 1024 px,
 * the form centred in the rest. Same look as the home page (light or dark with the system).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        'marketing grid min-h-dvh lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)] xl:grid-cols-[640px_minmax(0,1fr)]',
        brandFonts,
      )}
    >
      <AuthAside />
      <div className="relative flex min-h-dvh flex-col">
        <header className="flex h-16 items-center px-5 sm:px-8 lg:h-20">
          <Logo className="lg:hidden" />
        </header>
        <main className="grid flex-1 place-items-center px-5 pt-4 pb-12 sm:px-8">{children}</main>
        <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 py-6 text-center text-[13px] text-fg-subtle">
          <span>
            © {new Date().getFullYear()} AlgoTrade · Investments in the securities market are
            subject to market risks.
          </span>
          <span className="flex gap-4">
            <Link href="/legal#terms" className="hover:text-fg">
              Terms
            </Link>
            <Link href="/legal#privacy" className="hover:text-fg">
              Privacy
            </Link>
            <Link href="/legal#risk" className="hover:text-fg">
              Risk disclosure
            </Link>
          </span>
        </footer>
      </div>
    </div>
  );
}
