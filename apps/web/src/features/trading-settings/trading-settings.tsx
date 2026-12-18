'use client';

import type { BrokerSummary } from '@algotrade/api-client';
import { Alert } from '@algotrade/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { Skeleton } from '@algotrade/ui/skeleton';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { brokerKeys } from '@/features/brokers/query-keys';

import { bff, errorMessage } from '@/lib/bff';
import { formatDateTime } from '@/lib/format';

import { ALL, type BrokerOption, type SettingView, formatValue } from './model';
import { type EditorMode, PrecommitNotice, SettingsEditor } from './settings-editor';

interface HistoryEntry {
  id: number;
  key: string;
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

/** Settings › Trading rules: the trader's own values on top of the platform defaults. */
export function TradingRules({ canEdit }: { canEdit: boolean }) {
  return (
    <TradingSettingsScreen
      mode="trader"
      readOnly={!canEdit}
      intro={
        canEdit ? null : (
          <Alert tone="info">
            Your role follows the platform defaults below. Ask an admin for a role with “Set one’s
            own trading settings” to change them.
          </Alert>
        )
      }
    />
  );
}

/** Admin › Trading defaults: the values every trader starts from. */
export function TradingDefaultsAdmin() {
  return (
    <TradingSettingsScreen
      mode="admin"
      intro={
        <Alert tone="info">
          These are the starting values for every trader, and they apply at once. A guard rail keeps
          each default within safe limits (for example, risk per trade at least 1%). Untick “Traders
          may change this” to make a default binding for everyone.
        </Alert>
      }
    />
  );
}

function TradingSettingsScreen({
  mode,
  readOnly = false,
  intro,
}: {
  mode: EditorMode;
  readOnly?: boolean;
  intro: ReactNode;
}) {
  const queryClient = useQueryClient();
  const path = PATHS[mode];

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
    queryKey: [path, codes],
    queryFn: ({ signal }) =>
      bff<SettingView[]>(codes ? `${path}?brokers=${encodeURIComponent(codes)}` : path, {
        signal,
      }),
    enabled: !brokers.isPending,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: [path] });
  const onError = (error: unknown) => toast.error(errorMessage(error));

  const save = useMutation({
    mutationFn: ({ key, scope, value }: { key: string; scope: string; value: string }) =>
      bff<SettingView>(`${path}/${key}`, { method: 'PUT', body: { scope, value } }),
    onSuccess: async (saved, { scope }) => {
      const line = saved.scopes.find((s) => s.scope === scope);
      if (line?.pending) {
        toast.success(
          `Saved. ${saved.definition.label} becomes ${formatValue(saved.definition, line.pending.value)} on ${formatDateTime(line.pending.effectiveFrom)}.`,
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
      bff<SettingView>(`${path}/${key}?scope=${encodeURIComponent(scope)}`, { method: 'DELETE' }),
    onSuccess: async (saved) => {
      toast.success(`${saved.definition.label} reset.`);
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
          <SettingsEditor
            mode={mode}
            views={settings.data}
            brokers={brokers.data ?? []}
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
          <RecentChanges mode={mode} views={settings.data} />
        </>
      ) : settings.isPending ? (
        <Skeleton className="h-96" />
      ) : null}
    </div>
  );
}

function RecentChanges({ mode, views }: { mode: EditorMode; views: SettingView[] }) {
  const path = `${PATHS[mode]}/history`;
  const history = useQuery({
    queryKey: [PATHS[mode], 'history'],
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
            ? 'Every change to the platform defaults is kept.'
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
                    ? 'reset'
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
