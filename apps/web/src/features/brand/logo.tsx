import { cn } from '@algotrade/ui/cn';
import Link from 'next/link';

/** The AlgoTrade mark: an "A" peak with a marker point, in a rounded square of the brand colour. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-7', className)} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-accent" />
      <path
        d="M9 23.5 16 8.5l7 15"
        fill="none"
        className="stroke-accent-fg"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="19" r="2.2" className="fill-accent-fg" />
    </svg>
  );
}

/** Logo with the wordmark, linking home (or to the app for signed-in screens). */
export function Logo({ href = '/', className }: { href?: '/' | '/app'; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'flex items-center gap-2.5 text-[15px] font-semibold tracking-tight no-underline',
        className,
      )}
    >
      <LogoMark />
      <span>
        Algo<span className="font-normal text-fg-muted">Trade</span>
      </span>
    </Link>
  );
}
