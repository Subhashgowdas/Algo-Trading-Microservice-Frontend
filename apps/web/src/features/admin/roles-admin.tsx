'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Input } from '@algotrade/ui/input';
import { toast } from '@algotrade/ui/toaster';
import { ApiError } from '@algotrade/domain/problem';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Search, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';

import { bff, errorMessage } from '@/lib/bff';

/** auth-service /api/admin/** bodies (RoleAdminDtos). */
interface Permission {
  code: string;
  description: string;
}

interface Role {
  code: string;
  name: string;
  description: string | null;
  permissions: string[];
  systemRole: boolean;
  defaultForNewUsers: boolean;
  openForSignup: boolean;
  users: number;
  version: number;
}

interface UserRoles {
  id: number;
  email: string;
  roles: string[];
}

const keys = {
  roles: ['admin', 'roles'] as const,
  permissions: ['admin', 'permissions'] as const,
};

const NEW = '__new__';

/** A role holding any of these is an admin role: auth-service never offers it at sign-up. */
const ADMIN_PERMISSIONS = ['roles:manage', 'broker:admin', 'settings:defaults'];

/**
 * Roles are named sets of permissions. Admins create them, choose their permissions, and assign
 * them to users; a user's access token carries the permissions of all their roles from its next
 * refresh (within 15 minutes). auth-service enforces every rule (no lock-out, one default role,
 * built-in roles stay); this screen only shows them.
 */
export function RolesAdmin() {
  const [selected, setSelected] = useState<string | null>(null);
  const roles = useQuery({
    queryKey: keys.roles,
    queryFn: ({ signal }) => bff<Role[]>('admin/roles', { signal }),
  });
  const permissions = useQuery({
    queryKey: keys.permissions,
    queryFn: ({ signal }) => bff<Permission[]>('admin/permissions', { signal }),
    staleTime: Infinity, // they change only with a release
  });

  const role = roles.data?.find((r) => r.code === selected);

  return (
    <div className="grid gap-6">
      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Card className="self-start">
          <CardHeader>
            <CardTitle>Roles</CardTitle>
            <CardDescription>Select one to edit.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1">
            {roles.isError ? <Alert tone="error">{errorMessage(roles.error)}</Alert> : null}
            {roles.data?.map((r) => (
              <button
                key={r.code}
                type="button"
                onClick={() => setSelected(r.code)}
                className={cn(
                  'grid gap-0.5 rounded-md px-2 py-2 text-left text-sm hover:bg-surface-2',
                  selected === r.code && 'bg-surface-2 text-fg',
                )}
              >
                <span className="flex items-center gap-2 font-medium">
                  {r.name}
                  {r.defaultForNewUsers ? <Badge tone="accent">default</Badge> : null}
                  {r.systemRole ? <Badge>built-in</Badge> : null}
                  {r.openForSignup ? <Badge>sign-up</Badge> : null}
                </span>
                <span className="text-xs text-fg-subtle">
                  <code>{r.code}</code> · {r.users} user{r.users === 1 ? '' : 's'} ·{' '}
                  {r.permissions.length} permission{r.permissions.length === 1 ? '' : 's'}
                </span>
              </button>
            ))}
            <Button variant="secondary" className="mt-2" onClick={() => setSelected(NEW)}>
              <Plus aria-hidden /> New role
            </Button>
          </CardContent>
        </Card>

        {selected === NEW ? (
          <RoleEditor
            key={NEW}
            permissions={permissions.data ?? []}
            onSaved={(saved) => setSelected(saved.code)}
            onDeleted={() => setSelected(null)}
          />
        ) : role ? (
          // Remounts on a new version: the form starts from what was saved.
          <RoleEditor
            key={`${role.code}:${role.version}`}
            role={role}
            permissions={permissions.data ?? []}
            onSaved={(saved) => setSelected(saved.code)}
            onDeleted={() => setSelected(null)}
          />
        ) : (
          <Card className="self-start">
            <CardContent className="py-10 text-center text-sm text-fg-muted">
              Select a role, or create a new one.
            </CardContent>
          </Card>
        )}
      </div>

      <UserRolesCard roles={roles.data ?? []} />
    </div>
  );
}

function RoleEditor({
  role,
  permissions,
  onSaved,
  onDeleted,
}: {
  role?: Role;
  permissions: Permission[];
  onSaved: (role: Role) => void;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState('ROLE_');
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [granted, setGranted] = useState<Set<string>>(() => new Set(role?.permissions ?? []));
  const [isDefault, setIsDefault] = useState(role?.defaultForNewUsers ?? false);
  const [isOpen, setIsOpen] = useState(role?.openForSignup ?? false);
  const adminGrants = ADMIN_PERMISSIONS.filter((p) => granted.has(p));

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.roles });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name,
        description,
        permissions: [...granted],
        defaultForNewUsers: isDefault,
        openForSignup: isOpen && adminGrants.length === 0,
      };
      return role
        ? bff<Role>(`admin/roles/${role.code}`, {
            method: 'PUT',
            body: { ...body, expectedVersion: role.version },
          })
        : bff<Role>('admin/roles', { method: 'POST', body: { ...body, code: code.trim() } });
    },
    onSuccess: async (saved) => {
      toast.success(`${saved.name} saved. Users get the change at their next refresh.`);
      await refresh();
      onSaved(saved);
    },
    onError: async (error) => {
      toast.error(errorMessage(error));
      if (error instanceof ApiError && error.code === 'ROLE_CHANGED') await refresh();
    },
  });

  const remove = useMutation({
    mutationFn: () => bff<void>(`admin/roles/${role?.code}`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast.success(`${role?.name} deleted`);
      await refresh();
      onDeleted();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const toggle = (permission: string) =>
    setGranted((current) => {
      const next = new Set(current);
      if (next.has(permission)) next.delete(permission);
      else next.add(permission);
      return next;
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <Card className="self-start">
      <CardHeader>
        <CardTitle>{role ? role.name : 'New role'}</CardTitle>
        <CardDescription>
          {role ? (
            <>
              <code>{role.code}</code> · held by {role.users} active user
              {role.users === 1 ? '' : 's'}
            </>
          ) : (
            'The code is permanent: tokens and logs carry it.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          {role ? null : (
            <Field label="Code (ROLE_ then capitals, digits, underscores)">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))}
                placeholder="ROLE_TRADER"
                maxLength={50}
                required
              />
            </Field>
          )}
          <Field label="Name">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
            />
          </Field>
          <Field label="Description">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
            />
          </Field>

          <fieldset className="grid gap-2">
            <legend className="mb-1 text-xs font-medium text-fg-muted">Permissions</legend>
            {permissions.map((p) => (
              <label
                key={p.code}
                className="flex items-start gap-3 rounded-md border border-border px-3 py-2 text-sm hover:border-border-strong"
              >
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-[var(--color-accent)]"
                  checked={granted.has(p.code)}
                  onChange={() => toggle(p.code)}
                />
                <span className="grid gap-0.5">
                  <code className="text-xs">{p.code}</code>
                  <span className="text-fg-muted">{p.description}</span>
                </span>
              </label>
            ))}
            <p className="text-xs text-fg-subtle">
              Every user can always manage their own account, whatever their roles.
            </p>
          </fieldset>

          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-accent)]"
              checked={isDefault}
              disabled={role?.defaultForNewUsers}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            Default role for new sign-ups
            {role?.defaultForNewUsers ? (
              <span className="text-xs text-fg-subtle">
                (make another role the default to move it)
              </span>
            ) : null}
          </label>

          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-accent)]"
              checked={isOpen && adminGrants.length === 0}
              disabled={adminGrants.length > 0}
              onChange={(e) => setIsOpen(e.target.checked)}
            />
            New users can choose this role at sign-up
            {adminGrants.length > 0 ? (
              <span className="text-xs text-fg-subtle">
                (not while it holds {adminGrants.join(', ')})
              </span>
            ) : null}
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" loading={save.isPending}>
              <Save aria-hidden /> {role ? 'Save changes' : 'Create role'}
            </Button>
            {role && !role.systemRole ? (
              <Button
                type="button"
                variant="danger"
                loading={remove.isPending}
                disabled={role.users > 0 || role.defaultForNewUsers}
                title={
                  role.users > 0
                    ? 'Remove the role from its users first'
                    : role.defaultForNewUsers
                      ? 'Make another role the default first'
                      : undefined
                }
                onClick={() => {
                  if (window.confirm(`Delete ${role.name}?`)) remove.mutate();
                }}
              >
                <Trash2 aria-hidden /> Delete
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function UserRolesCard({ roles }: { roles: Role[] }) {
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<UserRoles | null>(null);

  const lookup = useMutation({
    mutationFn: (address: string) =>
      bff<UserRoles>(`admin/users?email=${encodeURIComponent(address)}`),
    onSuccess: setFound,
    onError: (error) => {
      setFound(null);
      toast.error(errorMessage(error));
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assign roles to a user</CardTitle>
        <CardDescription>
          Find an active user by email, tick their roles, save. They get the change at their next
          token refresh (within 15 minutes).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (email.trim()) lookup.mutate(email.trim());
          }}
        >
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@example.com"
            className="max-w-sm"
            aria-label="User email"
            required
          />
          <Button type="submit" variant="secondary" loading={lookup.isPending}>
            <Search aria-hidden /> Find
          </Button>
        </form>
        {found ? (
          <UserRoleEditor
            key={`${found.id}:${found.roles.join(',')}`}
            user={found}
            roles={roles}
            onSaved={setFound}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function UserRoleEditor({
  user,
  roles,
  onSaved,
}: {
  user: UserRoles;
  roles: Role[];
  onSaved: (user: UserRoles) => void;
}) {
  const queryClient = useQueryClient();
  const [assigned, setAssigned] = useState<Set<string>>(() => new Set(user.roles));

  const save = useMutation({
    mutationFn: () =>
      bff<UserRoles>(`admin/users/${user.id}/roles`, {
        method: 'PUT',
        body: { roles: [...assigned] },
      }),
    onSuccess: async (saved) => {
      toast.success(`Roles of ${saved.email} saved`);
      await queryClient.invalidateQueries({ queryKey: keys.roles }); // user counts
      onSaved(saved);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const unchanged =
    assigned.size === user.roles.length && user.roles.every((code) => assigned.has(code));

  return (
    <div className="grid gap-3 rounded-md border border-border p-4">
      <p className="text-sm font-medium">{user.email}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {roles.map((r) => (
          <label key={r.code} className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-accent)]"
              checked={assigned.has(r.code)}
              onChange={() =>
                setAssigned((current) => {
                  const next = new Set(current);
                  if (next.has(r.code)) next.delete(r.code);
                  else next.add(r.code);
                  return next;
                })
              }
            />
            {r.name} <code className="text-xs text-fg-subtle">{r.code}</code>
          </label>
        ))}
      </div>
      {assigned.size === 0 ? (
        <Alert tone="warn">
          With no roles this user can only manage their own account: no broker access.
        </Alert>
      ) : null}
      <div>
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={unchanged}>
          <Save aria-hidden /> Save roles
        </Button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-medium text-fg-muted">{label}</span>
      {children}
    </label>
  );
}
