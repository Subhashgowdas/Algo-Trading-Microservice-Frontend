'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Input } from '@algotrade/ui/input';
import { Clock, Lock, RotateCcw, Save } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { formatDateTime } from '@/lib/format';

import {
  ALL,
  type BrokerOption,
  CATEGORIES,
  DAILY_LOSS,
  type Definition,
  type ScopeValue,
  type SettingView,
  brokerScopesShown,
  checkValue,
  choiceLabel,
  formatValue,
  rangeText,
  scopeOf,
  sourceLabel,
  unitSuffix,
} from './model';

export type EditorMode = 'trader' | 'admin';

export interface EditorActions {
  save: (key: string, scope: string, value: string) => Promise<unknown>;
  clear: (key: string, scope: string) => Promise<unknown>;
  setOverridable?: (key: string, overridable: boolean) => Promise<unknown>;
}

/**
 * Every trading setting, grouped by category. The trader screen edits the trader's own values
 * (locked settings are read-only); the admin screen edits the platform defaults and which
 * settings traders may change. order-service enforces every rule; this only shows them.
 */
export function SettingsEditor({
  mode,
  views,
  brokers,
  readOnly = false,
  actions,
}: {
  mode: EditorMode;
  views: SettingView[];
  brokers: BrokerOption[];
  readOnly?: boolean;
  actions: EditorActions;
}) {
  return (
    <div className="grid gap-6">
      {CATEGORIES.map((category) => {
        const inCategory = views
          .filter((v) => v.definition.category === category.id)
          .sort((a, b) => a.definition.displayOrder - b.definition.displayOrder);
        if (inCategory.length === 0) return null;
        return (
          <Card key={category.id}>
            <CardHeader>
              <CardTitle>{category.title}</CardTitle>
              <CardDescription>{category.description}</CardDescription>
            </CardHeader>
            <CardContent className="grid divide-y divide-border">
              {inCategory.map((view) => (
                <SettingRow
                  key={view.definition.key}
                  mode={mode}
                  view={view}
                  brokers={brokerScopesShown(view, views, brokers)}
                  readOnly={readOnly}
                  actions={actions}
                />
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function SettingRow({
  mode,
  view,
  brokers,
  readOnly,
  actions,
}: {
  mode: EditorMode;
  view: SettingView;
  brokers: BrokerOption[];
  readOnly: boolean;
  actions: EditorActions;
}) {
  const { definition } = view;
  const locked = mode === 'trader' && !definition.traderOverridable;
  const editable = !readOnly && !locked;
  const all = scopeOf(view, ALL);
  const guard =
    mode === 'admin' ? rangeText(definition, definition.guardMin, definition.guardMax) : null;

  return (
    <div className="grid gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid max-w-xl gap-0.5">
          <span className="flex items-center gap-2 text-sm font-medium">
            {definition.label}
            {locked ? (
              <Badge>
                <Lock className="size-3" aria-hidden /> Set by the platform
              </Badge>
            ) : null}
          </span>
          <span className="text-sm text-fg-muted">{definition.description}</span>
          {guard ? (
            <span className="text-xs text-fg-subtle">
              Guard rail for the platform default: {guard}
            </span>
          ) : null}
        </div>
        {mode === 'admin' && actions.setOverridable ? (
          <OverridableToggle definition={definition} onChange={actions.setOverridable} />
        ) : null}
      </div>

      {all ? (
        <ScopeLine
          mode={mode}
          definition={definition}
          value={all}
          label={scopeLabel(definition, brokers.length > 0)}
          editable={editable}
          actions={actions}
        />
      ) : null}
      {brokers.map((broker) => {
        const value = scopeOf(view, broker.code);
        return value ? (
          <ScopeLine
            key={broker.code}
            mode={mode}
            definition={definition}
            value={value}
            label={broker.name}
            editable={editable}
            actions={actions}
          />
        ) : null;
      })}
      {definition.key === DAILY_LOSS &&
      brokers.length === 0 &&
      definition.scopeType === 'BROKER' ? (
        <p className="text-xs text-fg-subtle">
          One limit for the day across every broker. Choose “A limit per broker” above to set each
          broker separately.
        </p>
      ) : null}
    </div>
  );
}

function scopeLabel(definition: Definition, perBroker: boolean): string | null {
  if (definition.scopeType !== 'BROKER') return null;
  if (definition.key === DAILY_LOSS) {
    return perBroker ? 'Brokers without their own limit' : 'All brokers together';
  }
  return perBroker ? 'All brokers (unless set below)' : 'All brokers';
}

function ScopeLine({
  mode,
  definition,
  value,
  label,
  editable,
  actions,
}: {
  mode: EditorMode;
  definition: Definition;
  value: ScopeValue;
  label: string | null;
  editable: boolean;
  actions: EditorActions;
}) {
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };
  const save = (next: string) => run(() => actions.save(definition.key, value.scope, next));
  const clear = () => run(() => actions.clear(definition.key, value.scope));

  const current = value.ownValue ?? value.value;
  const canReset = editable && (value.ownValue !== null || value.pending !== null);
  const resetText =
    mode === 'trader'
      ? `Use ${sourceLabel(value.inheritedSource).toLowerCase()} (${formatValue(definition, value.inherited)})`
      : `Reset to ${formatValue(definition, value.inherited)}`;

  return (
    <div
      className={cn(
        'grid gap-2 rounded-md border border-border px-3 py-2.5',
        value.ownValue !== null && 'border-accent/40',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-fg-muted">{label ?? 'Value'}</span>
        <Badge tone={value.source === 'USER' ? 'accent' : 'neutral'}>
          {sourceLabel(value.source, value.sourceScope)}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {definition.valueType === 'BOOLEAN' ? (
          <BooleanControl
            checked={current === 'true'}
            disabled={!editable || busy}
            onChange={(next) => void save(String(next))}
          />
        ) : definition.valueType === 'CHOICE' ? (
          <ChoiceControl
            choices={definition.choices}
            selected={current}
            disabled={!editable || busy}
            onChange={(next) => void save(next)}
          />
        ) : (
          <NumberControl
            key={current}
            definition={definition}
            initial={current}
            asPlatformDefault={mode === 'admin'}
            disabled={!editable}
            busy={busy}
            onSave={save}
          />
        )}
        {canReset ? (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => void clear()}>
            <RotateCcw aria-hidden /> {resetText}
          </Button>
        ) : null}
      </div>

      {value.pending ? (
        <p className="flex items-start gap-1.5 text-xs text-warn">
          <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {value.pending.value === null
            ? `Your value is removed on ${formatDateTime(value.pending.effectiveFrom)}.`
            : `Changes to ${formatValue(definition, value.pending.value)} on ${formatDateTime(value.pending.effectiveFrom)}.`}{' '}
          A change that takes more risk waits until the next day.
        </p>
      ) : null}
    </div>
  );
}

function NumberControl({
  definition,
  initial,
  asPlatformDefault,
  disabled,
  busy,
  onSave,
}: {
  definition: Definition;
  initial: string;
  asPlatformDefault: boolean;
  disabled: boolean;
  busy: boolean;
  onSave: (value: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dirty = draft.trim() !== initial;
  const suffix = unitSuffix(definition);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = checkValue(definition, draft, asPlatformDefault);
    setError(problem);
    if (!problem && dirty) void onSave(draft.trim());
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Input
          type="number"
          inputMode="decimal"
          step={definition.valueType === 'INTEGER' ? 1 : 'any'}
          min={definition.minValue ?? undefined}
          max={definition.maxValue ?? undefined}
          value={draft}
          disabled={disabled}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          aria-label={definition.label}
          aria-invalid={error ? true : undefined}
          className={cn('w-32 tabular-nums', suffix && 'pr-10')}
        />
        {suffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-xs text-fg-subtle">
            {suffix}
          </span>
        ) : null}
      </div>
      {!disabled && dirty ? (
        <Button type="submit" size="sm" loading={busy}>
          <Save aria-hidden /> Save
        </Button>
      ) : null}
      {error ? (
        <p role="alert" className="w-full text-xs text-down">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function BooleanControl({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex h-6 w-11 items-center rounded-full border border-border px-0.5 transition-colors disabled:opacity-50',
        checked ? 'bg-accent' : 'bg-surface-2',
      )}
    >
      <span
        className={cn(
          'size-4.5 rounded-full bg-fg shadow transition-transform',
          checked && 'translate-x-5 bg-accent-fg',
        )}
      />
      <span className="sr-only">{checked ? 'On' : 'Off'}</span>
    </button>
  );
}

function ChoiceControl({
  choices,
  selected,
  disabled,
  onChange,
}: {
  choices: string[];
  selected: string;
  disabled: boolean;
  onChange: (choice: string) => void;
}) {
  return (
    <div role="radiogroup" className="inline-flex rounded-md border border-border p-0.5">
      {choices.map((choice) => (
        <button
          key={choice}
          type="button"
          role="radio"
          aria-checked={choice === selected}
          disabled={disabled}
          onClick={() => choice !== selected && onChange(choice)}
          className={cn(
            'rounded px-3 py-1 text-xs disabled:opacity-50',
            choice === selected ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg',
          )}
        >
          {choiceLabel(choice)}
        </button>
      ))}
    </div>
  );
}

function OverridableToggle({
  definition,
  onChange,
}: {
  definition: Definition;
  onChange: (key: string, overridable: boolean) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="flex items-center gap-2 text-xs text-fg-muted">
      <input
        type="checkbox"
        className="size-4 accent-[var(--color-accent)]"
        checked={definition.traderOverridable}
        disabled={busy}
        onChange={async (e) => {
          setBusy(true);
          try {
            await onChange(definition.key, e.target.checked);
          } finally {
            setBusy(false);
          }
        }}
      />
      Traders may change this
    </label>
  );
}

/** Shown above the trader's settings while pre-commitment is on. */
export function PrecommitNotice({ views }: { views: SettingView[] }) {
  const on =
    views.find((v) => v.definition.key === 'discipline.precommit.enabled')?.scopes[0]?.value ===
    'true';
  return on ? (
    <Alert tone="info">
      A stricter change applies at once. A change that takes more risk applies from the next day at
      00:00 IST, so a decision made in the heat of a trading day cannot loosen your rules until
      tomorrow.
    </Alert>
  ) : null;
}
