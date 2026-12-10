import {
  BriefcaseBusiness,
  LayoutDashboard,
  ListOrdered,
  type LucideIcon,
  Settings,
  Workflow,
} from 'lucide-react';
import type { Route } from 'next';

export interface NavItem {
  href: Route;
  label: string;
  icon: LucideIcon;
  /** Not built yet: shown so the layout is final, not clickable. */
  soon?: boolean;
  /** Paths that mark this item active (defaults to href exactly). */
  match?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/app', label: 'Overview', icon: LayoutDashboard },
  { href: '/app', label: 'Strategies', icon: Workflow, soon: true },
  { href: '/app', label: 'Orders', icon: ListOrdered, soon: true },
  { href: '/app', label: 'Portfolio', icon: BriefcaseBusiness, soon: true },
  { href: '/app/settings/brokers', label: 'Settings', icon: Settings, match: '/app/settings' },
];

export function isActive(item: NavItem, pathname: string): boolean {
  if (item.soon) return false;
  return item.match ? pathname.startsWith(item.match) : pathname === item.href;
}
