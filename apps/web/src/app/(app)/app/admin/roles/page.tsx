import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { RolesAdmin } from '@/features/admin/roles-admin';
import { requireSession } from '@/server/session/current';
import { canManageRoles } from '@/server/session/scopes';

export const metadata: Metadata = { title: 'Roles & access' };

/** Needs permission roles:manage: hidden from others, and auth-service checks it on every call. */
export default async function RolesPage() {
  const { session } = await requireSession('/app/admin/roles');
  if (!canManageRoles(session)) notFound();
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Roles &amp; access</h1>
        <p className="text-sm text-fg-muted">
          Create roles from permissions and assign them to users. A user gets every permission of
          every role they hold.
        </p>
      </div>
      <RolesAdmin />
    </div>
  );
}
