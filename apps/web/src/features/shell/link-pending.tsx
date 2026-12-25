'use client';

import { cn } from '@algotrade/ui/cn';
import { useLinkStatus } from 'next/link';

/**
 * Inside a <Link>: a small pulsing dot while the page it opens is on its way. Pages keep the
 * current screen until the next one is ready (no full-page skeleton), so this is the click's
 * feedback. It appears after 120 ms, so a fast navigation shows nothing.
 */
export function LinkPending({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        'size-1.5 shrink-0 rounded-full bg-accent transition-opacity duration-150',
        pending ? 'animate-pulse opacity-100 delay-120' : 'opacity-0',
        className,
      )}
    />
  );
}
