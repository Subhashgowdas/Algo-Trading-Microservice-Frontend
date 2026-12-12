'use client';

import type { ChangeEvent, ComponentProps } from 'react';

import { cn } from '../lib/cn';
import { Input } from './input';

/** The digits of `value`, at most `length` of them: "123 456" and "Code: 123456" both give "123456". */
export function digitsOnly(value: string, length: number): string {
  return value.replace(/\D/g, '').slice(0, length);
}

type CodeInputProps = Omit<ComponentProps<'input'>, 'type' | 'inputMode' | 'maxLength'> & {
  /** Number of digits. Default 6. */
  length?: number;
};

/**
 * Input for a numeric one-time code (email or SMS). Only digits can be entered: letters and
 * spaces typed or pasted are dropped as they arrive, and extra digits are cut off.
 * `inputMode="numeric"` alone does not do this: it only picks the keyboard on phones.
 * Works with react-hook-form's `register` and with a controlled `value`.
 */
export function CodeInput({ length = 6, onChange, className, ...props }: CodeInputProps) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const raw = input.value;
    const clean = digitsOnly(raw, length);
    if (clean !== raw) {
      // Keep the caret where the user was typing, not at the end.
      const caret = digitsOnly(raw.slice(0, input.selectionStart ?? raw.length), length).length;
      input.value = clean;
      input.setSelectionRange(caret, caret);
    }
    onChange?.(event);
  }

  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      spellCheck={false}
      className={cn('num tracking-[0.4em]', className)}
      {...props}
      onChange={handleChange}
    />
  );
}
