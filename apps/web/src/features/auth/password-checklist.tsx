'use client';

import { PASSWORD_RULES, PASSWORD_STRENGTH_LABELS, passwordStrength } from '@algotrade/domain/auth';
import { cn } from '@algotrade/ui/cn';
import { Check, Circle } from 'lucide-react';

const SEGMENT = ['bg-down', 'bg-warn', 'bg-up', 'bg-[color-mix(in_srgb,var(--up)_70%,#000)]'];

/**
 * The 4-segment strength meter and the live rule checklist under a new-password field. The rules
 * are the server's (domain/auth PASSWORD_RULES); `serverChecks` lists what only the server can
 * tell (e.g. "Not used before"), shown as pending.
 */
export function PasswordChecklist({
  value,
  serverChecks = [],
  id,
}: {
  value: string;
  serverChecks?: string[];
  id?: string;
}) {
  const strength = passwordStrength(value);
  return (
    <div id={id} className="grid gap-2.5">
      <div className="flex items-center gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden>
          {SEGMENT.map((color, i) => (
            <span
              key={color}
              className={cn(
                'h-1.5 rounded-full transition-colors',
                i < strength ? SEGMENT[strength - 1] : 'bg-surface-2',
              )}
            />
          ))}
        </div>
        <span className="w-16 text-right text-[13px] font-medium text-fg-muted" aria-live="polite">
          {value ? PASSWORD_STRENGTH_LABELS[strength] : ''}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(value);
          return (
            <li
              key={rule.id}
              className={cn('flex items-center gap-1.5', met ? 'text-up' : 'text-fg-subtle')}
            >
              {met ? (
                <Check className="size-3.5 shrink-0" aria-hidden />
              ) : (
                <Circle className="size-3.5 shrink-0" aria-hidden />
              )}
              <span>
                {rule.label}
                {rule.required ? '' : ' (optional)'}
                <span className="sr-only">{met ? ': done' : ': not yet'}</span>
              </span>
            </li>
          );
        })}
        {serverChecks.map((label) => (
          <li key={label} className="flex items-center gap-1.5 text-fg-subtle">
            <Circle className="size-3.5 shrink-0" aria-hidden />
            <span>
              {label}
              <span className="sr-only">: checked when you save</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
