'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

import { cn } from '../lib/cn';

/** A read-only value with a Copy button (for URLs and ids the user pastes elsewhere). */
export function CopyField({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard blocked (insecure origin or permission): select the text so Ctrl+C works.
      document.getElementById(fieldId(value))?.focus();
    }
  }

  return (
    <div
      className={cn('flex min-w-0 items-stretch rounded-md border border-border bg-bg', className)}
    >
      <input
        id={fieldId(value)}
        readOnly
        value={value}
        aria-label={label}
        onFocus={(e) => e.currentTarget.select()}
        className="min-w-0 flex-1 truncate bg-transparent px-3 py-2 font-mono text-xs text-fg outline-none"
      />
      <button
        type="button"
        onClick={() => void copy()}
        className="flex shrink-0 items-center gap-1.5 border-l border-border px-3 text-xs font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
      >
        {copied ? (
          <Check className="size-3.5 text-up" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
}

function fieldId(value: string) {
  return `copy-${value.replace(/[^a-zA-Z0-9]/g, '').slice(-24)}`;
}
