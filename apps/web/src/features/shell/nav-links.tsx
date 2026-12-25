'use client';

import { cn } from '@algotrade/ui/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { LinkPending } from './link-pending';
import { isActive, NAV_ITEMS } from './nav-items';

/** The sidebar navigation (desktop). */
export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="grid gap-0.5">
      {NAV_ITEMS.map((item) => {
        const base = 'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm';
        const content = (
          <>
            <item.icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{item.label}</span>
            {item.soon ? (
              <span className="ml-auto rounded-sm bg-surface-2 px-1.5 text-[10px] text-fg-subtle uppercase">
                soon
              </span>
            ) : null}
          </>
        );
        if (item.soon) {
          return (
            <span
              key={item.label}
              className={cn(base, 'cursor-default text-fg-subtle')}
              aria-disabled
            >
              {content}
            </span>
          );
        }
        const active = isActive(item, pathname);
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              base,
              active
                ? 'bg-accent/12 font-medium text-fg shadow-[inset_2px_0_0_var(--accent)]'
                : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg',
            )}
          >
            {content}
            <LinkPending className="ml-auto" />
          </Link>
        );
      })}
    </nav>
  );
}
