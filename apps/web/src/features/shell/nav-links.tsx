'use client';

import { cn } from '@algotrade/ui/cn';
import {
  Bell,
  BriefcaseBusiness,
  CandlestickChart,
  LayoutDashboard,
  ListOrdered,
  Settings,
  ShieldAlert,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Route } from 'next';

interface NavItem {
  href: Route;
  label: string;
  icon: LucideIcon;
  /** Not built yet: shown so the layout is final, not clickable. */
  soon?: boolean;
}

const ITEMS: NavItem[] = [
  { href: '/app', label: 'Overview', icon: LayoutDashboard },
  { href: '/app', label: 'Trade', icon: CandlestickChart, soon: true },
  { href: '/app', label: 'Orders', icon: ListOrdered, soon: true },
  { href: '/app', label: 'Portfolio', icon: BriefcaseBusiness, soon: true },
  { href: '/app', label: 'Strategies', icon: Workflow, soon: true },
  { href: '/app', label: 'Alerts', icon: Bell, soon: true },
  { href: '/app', label: 'Risk center', icon: ShieldAlert, soon: true },
  { href: '/app/settings/brokers', label: 'Settings', icon: Settings },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="grid gap-0.5">
      {ITEMS.map((item) => {
        const active =
          !item.soon &&
          (item.href === '/app' ? pathname === '/app' : pathname.startsWith('/app/settings'));
        const content = (
          <>
            <item.icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{item.label}</span>
            {item.soon ? (
              <span className="ml-auto rounded-sm bg-surface-2 px-1 text-[10px] text-fg-subtle uppercase">
                soon
              </span>
            ) : null}
          </>
        );
        const base = 'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm';
        return item.soon ? (
          <span
            key={item.label}
            className={cn(base, 'cursor-default text-fg-subtle')}
            aria-disabled
          >
            {content}
          </span>
        ) : (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              base,
              active ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:bg-surface-2/60 hover:text-fg',
            )}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
