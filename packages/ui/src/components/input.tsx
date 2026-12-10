import type { ComponentProps } from 'react';

import { cn } from '../lib/cn';

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      className={cn(
        'h-9 w-full min-w-0 rounded-md border border-border bg-surface px-3 text-sm text-fg transition-colors outline-none placeholder:text-fg-subtle',
        'focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-down aria-invalid:focus-visible:ring-down/40',
        className,
      )}
      {...props}
    />
  );
}
