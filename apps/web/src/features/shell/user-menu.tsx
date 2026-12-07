import { Button } from '@algotrade/ui/button';
import { LogOut } from 'lucide-react';

import { logoutAction } from '@/app/actions/session';

/** Signed-in user and sign-out; a plain form, so it works before JavaScript loads. */
export function UserMenu({ email }: { email: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="hidden max-w-56 truncate text-xs text-fg-muted sm:inline" title={email}>
        {email}
      </span>
      <form action={logoutAction}>
        <Button type="submit" variant="ghost" size="sm" aria-label="Sign out">
          <LogOut aria-hidden />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </form>
    </div>
  );
}
