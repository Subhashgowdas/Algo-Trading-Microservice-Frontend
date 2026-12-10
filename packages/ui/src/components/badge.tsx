import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '../lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] leading-none font-medium tracking-wide uppercase',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-2 text-fg-muted',
        up: 'bg-up/15 text-up',
        down: 'bg-down/15 text-down',
        warn: 'bg-warn/15 text-warn',
        accent: 'bg-accent/15 text-accent',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
