'use client';

import { cn } from '@algotrade/ui/cn';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { LogoMark } from '@/features/brand/logo';

import { isActive, NAV_ITEMS } from './nav-items';

/**
 * The navigation of full-screen pages (the trading workspace): a slim rail of icons on the left
 * edge, the same places as the sidebar, so the rest of the app is always one click away. A label
 * slides out beside each icon on hover or keyboard focus; the logo goes back to the overview.
 */
export function AppRail({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className={cn(
        'flex w-12 shrink-0 flex-col items-center gap-1 border-r border-border bg-surface/60 py-2',
        className,
      )}
    >
      <RailLink href="/app" label="Overview" active={false}>
        <LogoMark className="size-6" />
      </RailLink>
      <span className="my-1 h-px w-6 bg-border" aria-hidden />
      {NAV_ITEMS.map((item) => {
        const icon = <item.icon className="size-[18px]" aria-hidden />;
        if (item.soon) {
          return (
            <span
              key={item.label}
              aria-disabled
              className="group relative grid size-9 cursor-default place-items-center rounded-md text-fg-subtle/60"
            >
              {icon}
              <Flyout>
                {item.label} <span className="text-fg-subtle">· soon</span>
              </Flyout>
            </span>
          );
        }
        return (
          <RailLink
            key={item.label}
            href={item.href}
            label={item.label}
            active={isActive(item, pathname)}
          >
            {icon}
          </RailLink>
        );
      })}
    </nav>
  );
}

function RailLink({
  href,
  label,
  active,
  children,
}: {
  href: (typeof NAV_ITEMS)[number]['href'];
  label: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative grid size-9 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active
          ? 'bg-accent/15 text-accent shadow-[inset_2px_0_0_var(--accent)]'
          : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
      )}
    >
      {children}
      <Flyout>{label}</Flyout>
    </Link>
  );
}

/** The label beside an icon: shown on hover and on keyboard focus, never covering the icon. */
function Flyout({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 -translate-x-1 -translate-y-1/2 rounded-md border border-border bg-surface px-2 py-1 text-xs whitespace-nowrap text-fg opacity-0 shadow-md transition duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}
