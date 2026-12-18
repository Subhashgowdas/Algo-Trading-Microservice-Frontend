'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@algotrade/ui/dropdown-menu';
import { toast } from '@algotrade/ui/toaster';
import {
  ChevronDown,
  DatabaseZap,
  Gauge,
  KeyRound,
  Landmark,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { logoutAction } from '@/app/actions/session';

import { isActive, NAV_ITEMS } from './nav-items';

/**
 * Account menu: who is signed in, settings, sign out. On phones it also holds the navigation.
 * Admin screens appear for the permissions the user's roles grant (the backend checks them on every call).
 */
export function UserMenu({
  email,
  canEditBrokers = false,
  canManageRoles = false,
  canManageTradingDefaults = false,
}: {
  email: string;
  canEditBrokers?: boolean;
  canManageRoles?: boolean;
  canManageTradingDefaults?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, startSignOut] = useTransition();
  const initials = email.slice(0, 2).toUpperCase();

  const signOut = () =>
    startSignOut(async () => {
      try {
        await logoutAction(); // redirects to /login
      } catch (error) {
        if (isRedirect(error)) throw error;
        toast.error('Could not sign out. Please try again.');
      }
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pr-2.5 pl-1 text-sm text-fg-muted outline-none hover:border-border-strong hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Account menu"
      >
        <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-accent to-up text-[11px] font-semibold text-accent-fg">
          {initials}
        </span>
        <span className="hidden max-w-44 truncate sm:inline">{email}</span>
        <ChevronDown className="size-3.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>
          <p className="text-xs text-fg-subtle">Signed in as</p>
          <p className="truncate text-sm font-medium">{email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="md:hidden">
          {NAV_ITEMS.filter((item) => !item.soon).map((item) => (
            <DropdownMenuItem
              key={item.label}
              onSelect={() => router.push(item.href)}
              className={isActive(item, pathname) ? 'text-fg' : undefined}
            >
              <item.icon aria-hidden /> {item.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
        </div>
        <DropdownMenuItem onSelect={() => router.push('/app/settings/brokers')}>
          <Landmark aria-hidden /> Brokers
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push('/app/settings/trading')}>
          <Gauge aria-hidden /> Trading rules
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push('/app/settings/security')}>
          <ShieldCheck aria-hidden /> Security &amp; sessions
        </DropdownMenuItem>
        {canEditBrokers ? (
          <DropdownMenuItem onSelect={() => router.push('/app/admin/brokers')}>
            <DatabaseZap aria-hidden /> Broker catalogue (admin)
          </DropdownMenuItem>
        ) : null}
        {canManageRoles ? (
          <DropdownMenuItem onSelect={() => router.push('/app/admin/roles')}>
            <KeyRound aria-hidden /> Roles &amp; access (admin)
          </DropdownMenuItem>
        ) : null}
        {canManageTradingDefaults ? (
          <DropdownMenuItem onSelect={() => router.push('/app/admin/trading-defaults')}>
            <SlidersHorizontal aria-hidden /> Trading defaults (admin)
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signingOut}
          onSelect={signOut}
          className="data-[highlighted]:text-down"
        >
          <LogOut aria-hidden /> {signingOut ? 'Signing out…' : 'Sign out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function isRedirect(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    String(error.digest).startsWith('NEXT_REDIRECT')
  );
}
