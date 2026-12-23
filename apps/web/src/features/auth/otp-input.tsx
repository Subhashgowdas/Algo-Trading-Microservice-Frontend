'use client';

import { digitsOnly } from '@algotrade/ui/code-input';
import { cn } from '@algotrade/ui/cn';
import { useId, useRef, useState } from 'react';

/**
 * A 6-digit code: one real input laid over six boxes (AUTH_SPEC §10). Typing, pasting and the
 * phone's one-time-code autofill all go into the real input, so they work everywhere; the boxes
 * only show it. `onComplete` runs when the last digit arrives (the form submits itself).
 */
export function OtpInput({
  label,
  value,
  onChange,
  onComplete,
  error,
  hint,
  disabled,
  autoFocus,
  length = 6,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  error?: string | undefined;
  hint?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  length?: number;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].join(' ').trim();

  return (
    <fieldset className="grid gap-2" disabled={disabled}>
      <legend id={`${id}-legend`} className="mb-2 text-sm font-medium text-fg">
        {label}
      </legend>
      <div className="relative max-w-[396px]">
        <input
          ref={ref}
          id={id}
          name="code"
          value={value}
          aria-labelledby={`${id}-legend`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={length}
          spellCheck={false}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSelect={(event) => {
            // The caret always sits after the last digit, like the boxes show.
            const input = event.currentTarget;
            const end = input.value.length;
            if (input.selectionStart !== end) input.setSelectionRange(end, end);
          }}
          onChange={(event) => {
            const next = digitsOnly(event.target.value, length);
            onChange(next);
            if (next.length === length && value.length !== length) onComplete?.(next);
          }}
          className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent disabled:cursor-not-allowed"
        />
        <div aria-hidden className="grid grid-cols-6 gap-2 sm:gap-3">
          {Array.from({ length }, (_, i) => (
            <div
              key={i}
              className={cn(
                'grid h-14 place-items-center rounded-xl border bg-surface font-mono text-[26px] font-medium transition-[border-color,box-shadow] sm:h-16',
                error ? 'border-down' : 'border-border-strong',
                focused && i === active && !error && 'border-accent ring-[3px] ring-accent/20',
                focused && i === active && error && 'ring-[3px] ring-down/20',
                disabled && 'opacity-60',
              )}
            >
              {value[i] ?? (focused && i === active ? <Caret /> : '')}
            </div>
          ))}
        </div>
      </div>
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-[13px] text-fg-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-down">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function Caret() {
  return <span className="h-7 w-px animate-pulse bg-fg motion-reduce:animate-none" />;
}
