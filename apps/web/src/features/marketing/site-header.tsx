import { Button } from '@algotrade/ui/button';
import { Menu } from 'lucide-react';
import Link from 'next/link';

import { Logo } from '@/features/brand/logo';

const NAV = [
  { href: '/#features', label: 'Product' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#security', label: 'Security' },
  { href: '/#brokers', label: 'Brokers' },
  { href: '/#faq', label: 'FAQ' },
] as const;

/** Public pages' header. Works without JavaScript: the phone menu is a <details> element. */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-bg/75 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm text-fg-muted transition-colors hover:text-fg"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {signedIn ? (
            <Button asChild>
              <Link href="/app">Open terminal</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Get started</Link>
              </Button>
            </>
          )}
        </div>
        <details className="group relative ml-auto md:hidden">
          <summary
            className="grid size-9 cursor-pointer list-none place-items-center rounded-md border border-border text-fg-muted [&::-webkit-details-marker]:hidden"
            aria-label="Menu"
          >
            <Menu className="size-4" aria-hidden />
          </summary>
          <div className="absolute right-0 mt-2 grid w-56 gap-1 rounded-lg border border-border bg-surface p-2 shadow-xl">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-1 border-t border-border" />
            <Link
              href={signedIn ? '/app' : '/login'}
              className="rounded-md px-3 py-2 text-sm hover:bg-surface-2"
            >
              {signedIn ? 'Open terminal' : 'Sign in'}
            </Link>
            {signedIn ? null : (
              <Button asChild className="mt-1">
                <Link href="/register">Get started</Link>
              </Button>
            )}
          </div>
        </details>
      </div>
    </header>
  );
}
