import type { ComponentProps } from 'react';

import { cn } from '../lib/cn';

/**
 * A placeholder the size of the content it stands for, so nothing shifts when data arrives.
 * It stays invisible for its first 150 ms (the space is still held): data that arrives quickly
 * replaces it without a grey flash.
 */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className={cn('animate-skeleton rounded-md bg-surface-2', className)}
      {...props}
    />
  );
}
