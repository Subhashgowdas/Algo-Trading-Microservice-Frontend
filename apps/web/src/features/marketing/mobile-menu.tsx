'use client';

import { cn } from '@algotrade/ui/cn';
import { Menu } from 'lucide-react';
import { type KeyboardEvent, type MouseEvent, type ReactNode, useRef } from 'react';

/**
 * The phone menu: a <details> element, so it opens without JavaScript. With JavaScript it also
 * closes when a link is chosen (otherwise it would cover the section you jumped to) and on Escape.
 */
export function MobileMenu({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  const close = () => {
    if (ref.current) ref.current.open = false;
  };
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('a')) close();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDetailsElement>) => {
    if (event.key === 'Escape' && ref.current?.open) {
      close();
      ref.current.querySelector('summary')?.focus();
    }
  };

  return (
    <details ref={ref} className={cn('group', className)} onKeyDown={onKeyDown}>
      <summary
        aria-label={label}
        className="grid h-[42px] w-11 cursor-pointer list-none place-items-center rounded-[10px] border border-border bg-surface text-fg [&::-webkit-details-marker]:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </summary>
      <nav
        aria-label="Main menu"
        onClick={onClick}
        className="absolute inset-x-0 top-full grid border-b border-border bg-bg px-[max(5vw,16px)] pt-1.5 pb-4 shadow-lg"
      >
        {children}
      </nav>
    </details>
  );
}
