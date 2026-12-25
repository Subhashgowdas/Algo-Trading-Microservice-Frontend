'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Input } from '@algotrade/ui/input';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, History, Plus, RotateCcw, Upload } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';

import { bff, errorMessage } from '@/lib/bff';
import { formatDateTime } from '@/lib/format';
import { hasChanges, lineDiff } from '@/lib/line-diff';

import {
  type BrokerListItem,
  type BrokerMetadataView,
  discardDraft,
  type Draft,
  type HistoryEntry,
  type HistoryItem,
  JSON_SECTIONS,
  type JsonSection,
  loadDraft,
  newBrokerDraft,
  type Problem,
  saveDraft,
  sectionsOf,
  toDocument,
  toDraft,
  type ValidationResult,
} from './metadata-draft';

const adminKeys = {
  list: ['admin', 'brokers'] as const,
  broker: (code: string) => ['admin', 'brokers', code] as const,
  history: (code: string) => ['admin', 'brokers', code, 'history'] as const,
};

/**
 * The broker catalogue: edit a broker's metadata as a draft, validate it, review the diff against
 * the live version, publish it with a note, and roll back by republishing an earlier version.
 * Every instance of broker-service picks up a publish within seconds.
 */
export function BrokerCatalogueAdmin() {
  const [selected, setSelected] = useState<string | null>(null);
  const [newCode, setNewCode] = useState('');
  const [creating, setCreating] = useState(false);
  const list = useQuery({
    queryKey: adminKeys.list,
    queryFn: ({ signal }) => bff<BrokerListItem[]>('admin/brokers', { signal }),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Card className="self-start">
        <CardHeader>
          <CardTitle>Brokers</CardTitle>
          <CardDescription>Select one to edit.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-1">
          {list.data?.map((broker) => (
            <button
              key={broker.brokerCode}
              type="button"
              onClick={() => {
                setCreating(false);
                setSelected(broker.brokerCode);
              }}
              className={cn(
                'flex items-center justify-between rounded-md px-2 py-2 text-left text-sm hover:bg-surface-2',
                selected === broker.brokerCode && !creating && 'bg-surface-2 text-fg',
              )}
            >
              <span className="grid">
                <span className="font-medium">{broker.displayName}</span>
                <span className="text-xs text-fg-subtle">
                  {broker.brokerCode} · v{broker.version}
                </span>
              </span>
              <Badge tone={broker.status === 'ACTIVE' ? 'up' : 'neutral'}>{broker.status}</Badge>
            </button>
          ))}
          {list.isError ? <Alert tone="error">{errorMessage(list.error)}</Alert> : null}
          <form
            className="mt-3 grid gap-2 border-t border-border pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              const code = newCode.trim().toUpperCase();
              if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(code)) {
                toast.error('Code: upper-case letters, digits and _, starting with a letter.');
                return;
              }
              setCreating(true);
              setSelected(code);
            }}
          >
            <Input
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="New broker code, e.g. FYERS"
              aria-label="New broker code"
            />
            <Button type="submit" variant="secondary" size="sm">
              <Plus aria-hidden /> New broker
            </Button>
          </form>
        </CardContent>
      </Card>
      {selected ? (
        <BrokerEditor key={`${selected}:${creating}`} code={selected} isNew={creating} />
      ) : (
        <p className="text-sm text-fg-muted">Choose a broker on the left.</p>
      )}
    </div>
  );
}

function BrokerEditor({ code, isNew }: { code: string; isNew: boolean }) {
  const queryClient = useQueryClient();
  const live = useQuery({
    queryKey: adminKeys.broker(code),
    queryFn: ({ signal }) => bff<BrokerMetadataView>(`admin/brokers/${code}`, { signal }),
    enabled: !isNew,
  });
  // The admin's edits; until the first one, the draft is the saved one or else the live version.
  const [edited, setDraft] = useState<Draft | null>(
    () => loadDraft(code) ?? (isNew ? newBrokerDraft(code) : null),
  );
  const [problems, setProblems] = useState<Problem[] | null>(null);
  const [note, setNote] = useState('');

  const liveDraft = live.data ? toDraft(live.data.document, live.data.version) : null;
  const draft = edited ?? liveDraft;
  const liveVersion = live.data?.version ?? 0;
  const stale =
    draft !== null && !isNew && live.data !== undefined && draft.baseVersion !== liveVersion;

  const update = (change: (d: Draft) => Draft) => {
    if (!draft) return;
    const next = change(draft);
    saveDraft(next);
    setDraft(next);
    setProblems(null);
  };

  const validate = useMutation({
    mutationFn: async () => {
      if (!draft) return [];
      const parsed = toDocument(draft);
      if (!parsed.ok) return parsed.problems;
      const result = await bff<ValidationResult>('admin/brokers/validate', {
        method: 'POST',
        body: parsed.document as unknown as Record<string, unknown>,
      });
      return result.problems;
    },
    onSuccess: (found) => setProblems(found),
    onError: (error) => toast.error(errorMessage(error)),
  });

  const publish = useMutation({
    mutationFn: async () => {
      if (!draft) throw new Error('No draft');
      const parsed = toDocument(draft);
      if (!parsed.ok) {
        setProblems(parsed.problems);
        throw new Error('Fix the JSON first');
      }
      return bff<BrokerMetadataView>(`admin/brokers/${code}/publish`, {
        method: 'POST',
        body: {
          document: parsed.document as unknown as Record<string, unknown>,
          expectedVersion: draft.baseVersion,
          note,
        },
      });
    },
    onSuccess: (published) => {
      discardDraft(code);
      setDraft(toDraft(published.document, published.version));
      setNote('');
      setProblems(null);
      queryClient.setQueryData(adminKeys.broker(code), published);
      void queryClient.invalidateQueries({ queryKey: adminKeys.list });
      void queryClient.invalidateQueries({ queryKey: adminKeys.history(code) });
      toast.success(
        `${code} v${published.version} published. All instances update within seconds.`,
      );
    },
    onError: (error) =>
      toast.error(
        error instanceof Error && !('problem' in error) ? error.message : errorMessage(error),
      ),
  });

  if (!draft) {
    return live.isError ? (
      <Alert tone="error">{errorMessage(live.error)}</Alert>
    ) : (
      <p className="text-sm text-fg-muted">Loading…</p>
    );
  }

  const before = liveDraft ? sectionsOf(liveDraft) : {};
  const after = sectionsOf(draft);
  const changed = Object.keys(after).filter((k) =>
    hasChanges(lineDiff(before[k] ?? '', after[k] ?? '')),
  );

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {code} {isNew ? '(new)' : `· live v${liveVersion}`}
          </CardTitle>
          <CardDescription>
            Your draft is kept in this browser until you publish or discard it. Nothing changes for
            users until you publish.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {stale ? (
            <Alert tone="warn">
              Someone published v{liveVersion} after your draft started (from v{draft.baseVersion}
              ). Discard your draft and reapply your change, or publishing will be refused.
            </Alert>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Display name">
              <Input
                value={draft.displayName}
                onChange={(e) => update((d) => ({ ...d, displayName: e.target.value }))}
              />
            </Field>
            <Field label="Status">
              <select
                value={draft.status}
                onChange={(e) =>
                  update((d) => ({
                    ...d,
                    status: e.target.value === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
                  }))
                }
                className="h-9 rounded-md border border-border bg-surface px-3 text-sm"
              >
                <option value="ACTIVE">ACTIVE (users can connect)</option>
                <option value="INACTIVE">INACTIVE (hidden)</option>
              </select>
            </Field>
            <Field label="API base URL">
              <Input
                value={draft.baseUrl}
                onChange={(e) => update((d) => ({ ...d, baseUrl: e.target.value }))}
              />
            </Field>
            <Field label="Login URL">
              <Input
                value={draft.authUrl}
                onChange={(e) => update((d) => ({ ...d, authUrl: e.target.value }))}
              />
            </Field>
          </div>
          {JSON_SECTIONS.map((section) => (
            <JsonEditor
              key={section}
              section={section}
              value={draft.json[section]}
              changed={changed.includes(section)}
              problems={
                problems?.filter(
                  (p) =>
                    p.path === section ||
                    p.path.startsWith(`${section}.`) ||
                    p.path.startsWith(`${section}[`),
                ) ?? []
              }
              onChange={(value) => update((d) => ({ ...d, json: { ...d.json, [section]: value } }))}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Review and publish</CardTitle>
          <CardDescription>
            {changed.length
              ? `Changed: ${changed.join(', ')}`
              : 'No changes against the live version.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {changed.map((key) => (
            <DiffView key={key} title={key} before={before[key] ?? ''} after={after[key] ?? ''} />
          ))}
          {problems !== null ? (
            problems.length === 0 ? (
              <Alert tone="success">
                <CheckCircle2 aria-hidden /> Valid: the adapters can load this version.
              </Alert>
            ) : (
              <Alert tone="error">
                <ul className="grid gap-1">
                  {problems.map((p) => (
                    <li key={`${p.path}:${p.message}`}>
                      <code className="text-xs">{p.path}</code>: {p.message}
                    </li>
                  ))}
                </ul>
              </Alert>
            )
          ) : null}
          <Field label="Note for the history (required)">
            <Input
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What changed and why"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              loading={validate.isPending}
              onClick={() => validate.mutate()}
            >
              <CheckCircle2 aria-hidden /> Validate
            </Button>
            <Button
              loading={publish.isPending}
              disabled={!note.trim() || (changed.length === 0 && !isNew) || stale}
              onClick={() => publish.mutate()}
            >
              <Upload aria-hidden /> Publish v{liveVersion + 1}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                discardDraft(code);
                setDraft(liveDraft ?? newBrokerDraft(code));
                setProblems(null);
              }}
            >
              Discard draft
            </Button>
          </div>
        </CardContent>
      </Card>

      {!isNew ? (
        <HistoryCard code={code} liveVersion={liveVersion} onLoad={(d) => update(() => d)} />
      ) : null}
    </div>
  );
}

function HistoryCard({
  code,
  liveVersion,
  onLoad,
}: {
  code: string;
  liveVersion: number;
  onLoad: (draft: Draft) => void;
}) {
  const queryClient = useQueryClient();
  const history = useQuery({
    queryKey: adminKeys.history(code),
    queryFn: ({ signal }) => bff<HistoryItem[]>(`admin/brokers/${code}/history`, { signal }),
  });
  const [rollbackNote, setRollbackNote] = useState('');

  const load = useMutation({
    mutationFn: (version: number) => bff<HistoryEntry>(`admin/brokers/${code}/history/${version}`),
    onSuccess: (entry) => {
      onLoad({ ...toDraft(entry.document, liveVersion) });
      toast.info(`v${entry.item.version} loaded into your draft. Review the diff, then publish.`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const republish = useMutation({
    mutationFn: (version: number) =>
      bff<BrokerMetadataView>(`admin/brokers/${code}/history/${version}/republish`, {
        method: 'POST',
        body: { expectedVersion: liveVersion, note: rollbackNote },
      }),
    onSuccess: (published) => {
      discardDraft(code);
      setRollbackNote('');
      queryClient.setQueryData(adminKeys.broker(code), published);
      void queryClient.invalidateQueries({ queryKey: adminKeys.list });
      void queryClient.invalidateQueries({ queryKey: adminKeys.history(code) });
      toast.success(`Rolled back: published as v${published.version}.`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const items = useMemo(() => history.data ?? [], [history.data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-accent" aria-hidden /> History
        </CardTitle>
        <CardDescription>
          Every published version. Rolling back publishes the old version again as a new one.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {items.length === 0 ? (
          <p className="text-sm text-fg-muted">
            No versions published through this screen yet (the current one came from the setup
            script).
          </p>
        ) : (
          <>
            <Field label="Note for a rollback">
              <Input
                value={rollbackNote}
                maxLength={500}
                onChange={(e) => setRollbackNote(e.target.value)}
                placeholder="Why roll back"
              />
            </Field>
            <ul className="grid gap-2">
              {items.map((item) => (
                <li
                  key={item.version}
                  className="flex flex-wrap items-center gap-3 rounded-md border border-border px-3 py-2 text-sm"
                >
                  <span className="num font-medium">v{item.version}</span>
                  <span className="flex-1 text-fg-muted">{item.note}</span>
                  <span className="text-xs text-fg-subtle">
                    {formatDateTime(item.publishedAt)} · user {item.publishedBy}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => load.mutate(item.version)}>
                    Load into draft
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={item.version === liveVersion || !rollbackNote.trim()}
                    loading={republish.isPending && republish.variables === item.version}
                    onClick={() => republish.mutate(item.version)}
                  >
                    <RotateCcw aria-hidden /> Roll back to this
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function JsonEditor({
  section,
  value,
  changed,
  problems,
  onChange,
}: {
  section: JsonSection;
  value: string;
  changed: boolean;
  problems: Problem[];
  onChange: (value: string) => void;
}) {
  const lines = value.split('\n').length;
  return (
    <details className="group rounded-lg border border-border" open={problems.length > 0}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium">
        <code>{section}</code>
        {changed ? <Badge tone="accent">changed</Badge> : null}
        {problems.length ? <Badge tone="down">{problems.length} problem(s)</Badge> : null}
        <span className="ml-auto text-xs text-fg-subtle">{lines} lines</span>
      </summary>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        aria-label={`${section} JSON`}
        rows={Math.min(30, Math.max(6, lines))}
        className="block w-full resize-y border-t border-border bg-bg/40 p-3 font-mono text-xs leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </details>
  );
}

function DiffView({ title, before, after }: { title: string; before: string; after: string }) {
  const diff = lineDiff(before, after);
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <p className="border-b border-border bg-surface-2 px-3 py-1.5 text-xs font-medium">
        <code>{title}</code>
      </p>
      <pre className="max-h-72 overflow-auto text-xs leading-5">
        {diff
          .filter((line) => line.kind !== 'same')
          .map((line, i) => (
            <div
              key={i}
              className={cn(
                'px-3',
                line.kind === 'added' ? 'bg-up/10 text-up' : 'bg-down/10 text-down',
              )}
            >
              {line.kind === 'added' ? '+ ' : '- '}
              {line.text}
            </div>
          ))}
      </pre>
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
