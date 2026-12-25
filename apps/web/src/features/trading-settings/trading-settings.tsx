'use client';

import type { BrokerSummary } from '@algotrade/api-client';
import { Alert } from '@algotrade/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { Skeleton } from '@algotrade/ui/skeleton';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { brokerKeys } from '@/features/brokers/query-keys';

import { bff, errorMessage } from '@/lib/bff';
import { formatDateTime } from '@/lib/format';

import {
  ALL,
  type BrokerOption,
  type RoleOption,
  type SettingView,
  formatValue,
  missingRules,
  roleName,
} from './model';
import { type EditorMode, PrecommitNotice, SettingsEditor } from './settings-editor';

interface HistoryEntry {
  id: number;
  key: string;
  /** The role an admin's change was for; null for a trader's own change. */
  role: string | null;
  scope: string;
  value: string | null;
  effectiveFrom: string;
  changedBy: number;
  reason: string | null;
  createdAt: string;
}

const PATHS: Record<EditorMode, string> = {
  trader: 'trading-settings',
  admin: 'admin/trading-settings',
};

/** Settings › Trading rules: the admin's values for the trader's role, and their own on top. */
export function TradingRules({ canEdit }: { canEdit: boolean }) {
  return (
    <TradingSettingsScreen
      mode="trader"
      readOnly={!canEdit}
      intro={
        canEdit ? null : (
          <Alert tone="info">
            The admin sets these rules for your role. Ask an admin for a role with “Set one’s own
            trading settings” to change the ones they leave open.
          </Alert>
        )
      }
    />
  );
}

/**
 * Admin › Trading defaults: the values for each role. Nothing is set to begin with; a role whose
 * rules are empty cannot trade until they are set here.
 */
export function TradingDefaultsAdmin({ canListRoles }: { canListRoles: boolean }) {
  const roles = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: ({ signal }) => bff<RoleOption[]>('admin/roles', { signal }),
    enabled: canListRoles,
    staleTime: 60_000,
  });
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('ROLE_TRADER');
  const list = roles.data ?? [];
  // Trader first when there is one: it is the role most users trade with.
  const role = canListRoles
    ? (picked ?? list.find((r) => r.code === 'ROLE_TRADER')?.code ?? list[0]?.code ?? null)
    : /^ROLE_[A-Z][A-Z0-9_]{1,44}$/.test(typed)
      ? typed
      : null;

  return (
    <div className="grid gap-6">
      <Alert tone="info">
        Set the trading rules for each role. Nothing is set to begin with: users of a role whose
        rules are empty cannot trade until you set them. Your values apply at once and stay within a
        guard rail (for example, risk per trade at least 1%). Untick “Traders may change this” to
        make a value binding; turn on pre-commitment for a role to make traders’ looser changes wait
        a day.
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>Role</CardTitle>
          <CardDescription>The rules below are for users with this role.</CardDescription>
        </CardHeader>
        <CardContent>
          {canListRoles ? (
            roles.isError ? (
              <Alert tone="error">{errorMessage(roles.error)}</Alert>
            ) : roles.isPending ? (
              <Skeleton className="h-9 w-64" />
            ) : (
              <div role="radiogroup" aria-label="Role" className="flex flex-wrap gap-2">
                {list.map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    role="radio"
                    aria-checked={r.code === role}
                    onClick={() => setPicked(r.code)}
                    className={
                      r.code === role
                        ? 'rounded-md border border-accent bg-accent px-3 py-1.5 text-sm text-accent-fg'
                        : 'rounded-md border border-border px-3 py-1.5 text-sm text-fg-muted hover:text-fg'
                    }
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            )
          ) : (
            <label className="grid max-w-xs gap-1 text-sm">
              Role code
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))}
                className="rounded-md border border-border bg-surface px-3 py-1.5 font-mono text-sm"
              />
              <span className="text-xs text-fg-subtle">
                Without “Manage roles” the role list cannot be shown; type a code such as
                ROLE_TRADER.
              </span>
            </label>
          )}
        </CardContent>
      </Card>
      {role ? (
        <TradingSettingsScreen key={role} mode="admin" role={role} roles={list} intro={null} />
      ) : null}
    </div>
  );
}

function TradingSettingsScreen({
  mode,
  role = null,
  roles = [],
  readOnly = false,
  intro,
}: {
  mode: EditorMode;
  /** Admin: the role whose values are shown and changed. */
  role?: string | null;
  roles?: RoleOption[];
  readOnly?: boolean;
  intro: ReactNode;
}) {
  const queryClient = useQueryClient();
  const path = PATHS[mode];
  /** "?role=ROLE_TRADER&" for the admin, "?" for the trader: every request names the role. */
  const query = (params: Record<string, string>) => {
    const all = role ? { role, ...params } : params;
    const text = new URLSearchParams(all).toString();
    return text ? `?${text}` : '';
  };

  // The broker list comes from the broker catalogue; without it only "all brokers" values show.
  const brokers = useQuery({
    queryKey: brokerKeys.catalogue(),
    queryFn: ({ signal }) => bff<BrokerSummary[]>('brokers', { signal }),
    select: (list): BrokerOption[] =>
      list.map((b) => ({
        code: (b.brokerCode ?? '').toUpperCase(),
        name: b.displayName ?? b.brokerCode ?? '',
      })),
    staleTime: 5 * 60_000,
  });
  const codes = (brokers.data ?? []).map((b) => b.code).join(',');
  const settings = useQuery({
    queryKey: [path, role, codes],
    queryFn: ({ signal }) =>
      bff<SettingView[]>(`${path}${query(codes ? { brokers: codes } : {})}`, { signal }),
    enabled: !brokers.isPending,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: [path] });
  const onError = (error: unknown) => toast.error(errorMessage(error));

  const save = useMutation({
    mutationFn: ({ key, scope, value }: { key: string; scope: string; value: string }) =>
      bff<SettingView>(`${path}/${key}${query({})}`, { method: 'PUT', body: { scope, value } }),
    onSuccess: async (saved, { scope }) => {
      const line = saved.scopes.find((s) => s.scope === scope);
      if (line?.pending) {
        toast.success(
          `Saved. ${saved.definition.label} stays ${formatValue(saved.definition, line.value)} today and becomes ${formatValue(saved.definition, line.pending.value)} from ${formatDateTime(line.pending.effectiveFrom)}.`,
        );
      } else {
        toast.success(`${saved.definition.label} saved.`);
      }
      await refresh();
    },
    onError,
  });

  const clear = useMutation({
    mutationFn: ({ key, scope }: { key: string; scope: string }) =>
      bff<SettingView>(`${path}/${key}${query({ scope })}`, { method: 'DELETE' }),
    onSuccess: async (saved) => {
      toast.success(`${saved.definition.label} updated.`);
      await refresh();
    },
    onError,
  });

  const overridable = useMutation({
    mutationFn: ({ key, value }: { key: string; value: boolean }) =>
      bff(`admin/trading-settings/${key}/overridable`, {
        method: 'PUT',
        body: { traderOverridable: value },
      }),
    onSuccess: refresh,
    onError,
  });

  return (
    <div className="grid gap-6">
      {intro}
      {brokers.isError ? (
        <Alert tone="warn">
          The broker list could not be loaded ({errorMessage(brokers.error)}), so only values for
          all brokers are shown.
        </Alert>
      ) : null}
      {settings.isError ? <Alert tone="error">{errorMessage(settings.error)}</Alert> : null}
      {settings.data ? (
        <>
          {mode === 'trader' ? <PrecommitNotice views={settings.data} /> : null}
          <MissingRules mode={mode} role={role} views={settings.data} />
          <SettingsEditor
            mode={mode}
            views={settings.data}
            brokers={brokers.data ?? []}
            roles={roles}
            role={role}
            readOnly={readOnly}
            actions={{
              save: (key, scope, value) => save.mutateAsync({ key, scope, value }).catch(() => {}),
              clear: (key, scope) => clear.mutateAsync({ key, scope }).catch(() => {}),
              setOverridable:
                mode === 'admin'
                  ? (key, value) => overridable.mutateAsync({ key, value }).catch(() => {})
                  : undefined,
            }}
          />
          <RecentChanges mode={mode} role={role} views={settings.data} />
        </>
      ) : settings.isPending ? (
        <Skeleton className="h-96" />
      ) : null}
    </div>
  );
}

/** Rules still empty at all brokers: a trader cannot trade until every one is set. */
function MissingRules({
  mode,
  role,
  views,
}: {
  mode: EditorMode;
  role: string | null;
  views: SettingView[];
}) {
  const missing = missingRules(views);
  if (missing.length === 0) return null;
  return (
    <Alert tone="warn">
      {mode === 'admin'
        ? `Not set for ${roleName(role)} yet: ${missing.join(', ')}. Users with only this role cannot trade until these are set.`
        : `Not set for your role yet: ${missing.join(', ')}. You cannot trade until the admin sets them.`}
    </Alert>
  );
}

function RecentChanges({
  mode,
  role,
  views,
}: {
  mode: EditorMode;
  role: string | null;
  views: SettingView[];
}) {
  const path = `${PATHS[mode]}/history${role ? `?role=${encodeURIComponent(role)}` : ''}`;
  const history = useQuery({
    queryKey: [PATHS[mode], 'history', role],
    queryFn: ({ signal }) => bff<HistoryEntry[]>(path, { signal }),
  });
  const byKey = new Map(views.map((v) => [v.definition.key, v.definition]));
  const entries = (history.data ?? []).slice(0, 20);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent changes</CardTitle>
        <CardDescription>
          {mode === 'admin'
            ? `Every change to the ${roleName(role)} role's values is kept.`
            : 'Every change you made is kept, with when it took effect.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {history.isError ? <Alert tone="error">{errorMessage(history.error)}</Alert> : null}
        {history.data && entries.length === 0 ? (
          <p className="text-sm text-fg-muted">No changes yet.</p>
        ) : null}
        <ul className="grid gap-2 text-sm">
          {entries.map((entry) => {
            const definition = byKey.get(entry.key);
            return (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2">
                <span>
                  <span className="font-medium">{definition?.label ?? entry.key}</span>
                  {entry.scope !== ALL ? (
                    <span className="text-fg-subtle"> · {entry.scope}</span>
                  ) : null}
                  {' → '}
                  {entry.value === null
                    ? 'cleared'
                    : definition
                      ? formatValue(definition, entry.value)
                      : entry.value}
                </span>
                <span className="text-xs text-fg-subtle">
                  {new Date(entry.effectiveFrom) > new Date(entry.createdAt)
                    ? `from ${formatDateTime(entry.effectiveFrom)}`
                    : formatDateTime(entry.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
