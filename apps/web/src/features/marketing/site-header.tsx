import { Button } from '@algotrade/ui/button';
import Link from 'next/link';

import { Logo } from '@/features/brand/logo';

import { MobileMenu } from './mobile-menu';

const NAV = [
  { href: '/#platform', label: 'Platform' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#risk-engine', label: 'Risk engine' },
  { href: '/#roadmap', label: 'Roadmap' },
  { href: '/#security', label: 'Security' },
  { href: '/#faq', label: 'FAQ' },
] as const;

const pill = 'h-10 rounded-full px-[18px] text-[14.5px] font-semibold';

/** Public pages' header. The phone menu is a <details> element, so it works without JavaScript. */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/80 px-[max(5vw,16px)] backdrop-blur-md backdrop-saturate-150">
      <div className="mx-auto flex h-[66px] max-w-[1240px] items-center gap-3 lg:gap-8">
        <Logo />
        <nav aria-label="Main" className="hidden gap-6.5 text-[15px] lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-fg-muted no-underline transition-colors hover:text-fg"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <span className="flex-1" />
        {signedIn ? (
          <Button asChild className={`${pill} bg-fg text-bg hover:bg-fg/90`}>
            <Link href="/app">Open terminal</Link>
          </Button>
        ) : (
          <>
            <Button
              asChild
              variant="secondary"
              className={`${pill} hidden bg-surface lg:inline-flex`}
            >
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild className={`${pill} bg-fg text-bg hover:bg-fg/90`}>
              <Link href="/signup">Get started</Link>
            </Button>
          </>
        )}
        <MobileMenu label="Menu" className="lg:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="border-b border-border py-3.5 no-underline"
            >
              {item.label}
            </Link>
          ))}
          {signedIn ? null : (
            <Link href="/login" className="py-3.5 no-underline">
              Sign in
            </Link>
          )}
        </MobileMenu>
      </div>
    </header>
  );
}
