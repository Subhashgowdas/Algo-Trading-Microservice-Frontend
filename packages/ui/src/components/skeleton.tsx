import type { ComponentProps } from 'react';

import { cn } from '../lib/cn';

/** A placeholder the size of the content it stands for, so nothing shifts when data arrives. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-md bg-surface-2', className)}
      {...props}
    />
  );
}
