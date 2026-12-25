'use client';

import { useId, type ReactElement, type ReactNode, cloneElement } from 'react';

import { cn } from '../lib/cn';

interface FormFieldProps {
  label: ReactNode;
  /** The control: an Input or similar that accepts id, aria-invalid and aria-describedby. */
  children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
  error?: string | undefined;
  hint?: ReactNode;
  className?: string;
  /** Right-aligned element next to the label, e.g. "Forgot password?". */
  labelAside?: ReactNode;
  /** Replaces the label's default text style (small, muted). */
  labelClassName?: string;
}

/** Label, control, hint and error wired together for screen readers. */
export function FormField({
  label,
  children,
  error,
  hint,
  className,
  labelAside,
  labelClassName,
}: FormFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('grid gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={labelClassName ?? 'text-xs font-medium text-fg-muted'}>
          {label}
        </label>
        {labelAside}
      </div>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && !error ? (
        <p id={hintId} className="text-xs text-fg-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-down">
          {error}
        </p>
      ) : null}
    </div>
  );
}
