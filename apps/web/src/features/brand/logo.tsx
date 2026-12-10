import { cn } from '@algotrade/ui/cn';
import Link from 'next/link';

/** The AlgoTrade mark: a rising trend line in a rounded square. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-7', className)} aria-hidden>
      <defs>
        <linearGradient id="at-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--up)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" className="fill-surface-2" />
      <path
        d="M7 21.5l5.5-6.5 4.5 3.5 8-10"
        fill="none"
        stroke="url(#at-mark)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="8.5" r="2.2" fill="var(--up)" />
    </svg>
  );
}

/** Logo with the wordmark, linking home (or to the app for signed-in screens). */
export function Logo({ href = '/', className }: { href?: '/' | '/app'; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'flex items-center gap-2.5 text-[15px] font-semibold tracking-tight',
        className,
      )}
    >
      <LogoMark />
      <span>
        Algo<span className="text-accent">Trade</span>
      </span>
    </Link>
  );
}
