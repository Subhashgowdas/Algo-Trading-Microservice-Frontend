import { cva, type VariantProps } from 'class-variance-authority';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '../lib/cn';

const alertVariants = cva(
  'flex gap-2.5 rounded-md border px-3 py-2.5 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      tone: {
        info: 'border-accent/30 bg-accent/10 text-fg',
        success: 'border-up/30 bg-up/10 text-fg',
        warn: 'border-warn/30 bg-warn/10 text-fg',
        error: 'border-down/30 bg-down/10 text-fg',
      },
    },
    defaultVariants: { tone: 'info' },
  },
);

const ICONS = { info: Info, success: CheckCircle2, warn: AlertTriangle, error: XCircle } as const;

export function Alert({
  className,
  tone,
  children,
  ...props
}: ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  const Icon = ICONS[tone ?? 'info'];
  return (
    <div
      role={tone === 'error' || tone === 'warn' ? 'alert' : 'status'}
      className={cn(alertVariants({ tone }), className)}
      {...props}
    >
      <Icon aria-hidden />
      <div className="grid gap-0.5">{children}</div>
    </div>
  );
}
