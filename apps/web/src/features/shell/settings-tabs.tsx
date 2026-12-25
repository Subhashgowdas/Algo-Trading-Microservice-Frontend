'use client';

import { cn } from '@algotrade/ui/cn';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { LinkPending } from './link-pending';

const TABS: { href: Route; label: string }[] = [
  { href: '/app/settings/brokers', label: 'Brokers' },
  { href: '/app/settings/trading', label: 'Trading rules' },
  { href: '/app/settings/security', label: 'Security' },
];

export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className="flex gap-1 border-b border-border">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm',
              active ? 'border-accent text-fg' : 'border-transparent text-fg-muted hover:text-fg',
            )}
          >
            {tab.label}
            <LinkPending />
          </Link>
        );
      })}
    </nav>
  );
}
