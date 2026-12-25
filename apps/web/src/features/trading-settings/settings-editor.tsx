'use client';

import { Alert } from '@algotrade/ui/alert';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Input } from '@algotrade/ui/input';
import { Clock, Lock, RotateCcw, Save, Users, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { formatDateTime } from '@/lib/format';
import { decimalOnly, digitsOnly } from '@/lib/number-input';

import {
  ALL,
  type BrokerOption,
  CATEGORIES,
  DAILY_LOSS,
  type Definition,
  type RoleOption,
  type ScopeValue,
  type SettingView,
  brokerScopesShown,
  checkValue,
  choiceLabel,
  formatValue,
  rangeText,
  roleName,
  scopeOf,
  sourceLabel,
  unitSuffix,
  whoCanChange,
} from './model';

export type EditorMode = 'trader' | 'admin';

export interface EditorActions {
  save: (key: string, scope: string, value: string) => Promise<unknown>;
  clear: (key: string, scope: string) => Promise<unknown>;
  setOverridable?: (key: string, overridable: boolean) => Promise<unknown>;
}

/**
 * Every trading setting, grouped by category. The trader screen edits the trader's own values
 * (settings only the admin may change are read-only); the admin screen edits one role's values
 * and which settings traders may change. order-service enforces every rule; this only shows them.
 */
export function SettingsEditor({
  mode,
  views,
  brokers,
  roles = [],
  role = null,
  readOnly = false,
  actions,
}: {
  mode: EditorMode;
  views: SettingView[];
  brokers: BrokerOption[];
  /** Admin: every role, to tag who may change each setting. */
  roles?: RoleOption[];
  /** Admin: the role being edited. */
  role?: string | null;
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
                  roles={roles}
                  role={role}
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
  roles,
  role,
  readOnly,
  actions,
}: {
  mode: EditorMode;
  view: SettingView;
  brokers: BrokerOption[];
  roles: RoleOption[];
  role: string | null;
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
          <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
            {definition.label}
            {mode === 'admin' ? (
              <Badge title="Who may change this setting">
                <Users className="size-3" aria-hidden /> Can change:{' '}
                {whoCanChange(definition, roles)}
              </Badge>
            ) : locked ? (
              <Badge>
                <Lock className="size-3" aria-hidden /> Only the admin can change this
              </Badge>
            ) : null}
          </span>
          <span className="text-sm text-fg-muted">{definition.description}</span>
          {guard ? (
            <span className="text-xs text-fg-subtle">Allowed for an admin value: {guard}</span>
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
          role={role}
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
            role={role}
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

/** The tag on one value line. */
function tagFor(
  mode: EditorMode,
  value: ScopeValue,
  role: string | null,
): { text: string; own: boolean } {
  if (mode === 'trader') {
    return {
      text: sourceLabel(value.source, value.sourceRole, value.sourceScope, value.scope),
      own: value.source === 'USER',
    };
  }
  if (value.value === null) return { text: 'Not set', own: false };
  if (value.ownValue !== null) return { text: `Set for ${roleName(role)}`, own: true };
  return { text: 'From all brokers', own: false };
}

/** What clearing this line does, as the button says it; null when there is nothing to clear. */
function resetText(mode: EditorMode, definition: Definition, value: ScopeValue): string {
  if (value.inherited === null) {
    return mode === 'trader' ? 'Remove yours (your role has no value)' : 'Clear';
  }
  const shown = formatValue(definition, value.inherited);
  if (mode === 'admin') return `Use the all-brokers value (${shown})`;
  return value.inheritedSource === 'USER'
    ? `Use yours for all brokers (${shown})`
    : `Use the ${roleName(value.inheritedRole)} role's value (${shown})`;
}

function ScopeLine({
  mode,
  definition,
  value,
  label,
  role,
  editable,
  actions,
}: {
  mode: EditorMode;
  definition: Definition;
  value: ScopeValue;
  label: string | null;
  role: string | null;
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
  /**
   * Drops a waiting change by saving what applies now again (that is never looser, so it applies
   * at once and replaces the waiting one). With no value of one's own, clearing does the same.
   */
  const keepCurrent = () => (value.ownValue !== null ? save(value.ownValue) : clear());

  // The control shows what applies now; a waiting change is spelled out below it.
  const current = value.ownValue ?? value.value ?? '';
  const canReset = editable && value.ownValue !== null;
  const tag = tagFor(mode, value, role);

  return (
    <div
      className={cn(
        'grid gap-2 rounded-md border border-border px-3 py-2.5',
        tag.own && 'border-accent/40',
        value.value === null && 'border-dashed',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-fg-muted">{label ?? 'Value'}</span>
        <Badge tone={tag.own ? 'accent' : value.value === null ? 'warn' : 'neutral'}>
          {tag.text}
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
            asRoleValue={mode === 'admin'}
            disabled={!editable}
            busy={busy}
            onSave={save}
          />
        )}
        {canReset ? (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => void clear()}>
            <RotateCcw aria-hidden /> {resetText(mode, definition, value)}
          </Button>
        ) : null}
      </div>

      {value.pending ? (
        <div className="flex flex-wrap items-start justify-between gap-2 rounded bg-warn/10 px-2 py-1.5 text-xs text-warn">
          <p className="flex items-start gap-1.5">
            <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              Applies now: {formatValue(definition, value.value)}. Your change to{' '}
              {value.pending.value === null
                ? `remove your value (${formatValue(definition, value.inherited)})`
                : formatValue(definition, value.pending.value)}{' '}
              starts {formatDateTime(value.pending.effectiveFrom)}: with pre-commitment on, a change
              that takes more risk waits until the next day.
            </span>
          </p>
          {editable ? (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void keepCurrent()}>
              <X aria-hidden /> Cancel this change
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function NumberControl({
  definition,
  initial,
  asRoleValue,
  disabled,
  busy,
  onSave,
}: {
  definition: Definition;
  initial: string;
  asRoleValue: boolean;
  disabled: boolean;
  busy: boolean;
  onSave: (value: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dirty = draft.trim() !== initial && draft.trim() !== '';
  const suffix = unitSuffix(definition);
  const whole = definition.valueType === 'INTEGER';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = checkValue(definition, draft, asRoleValue);
    setError(problem);
    if (!problem && dirty) void onSave(draft.trim());
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Input
          inputMode={whole ? 'numeric' : 'decimal'}
          value={draft}
          disabled={disabled}
          placeholder={initial === '' ? 'Not set' : undefined}
          onChange={(e) => {
            setDraft(whole ? digitsOnly(e.target.value, 6) : decimalOnly(e.target.value, 4, 6));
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
  if (definition.key === PRECOMMIT) return null; // always the admin's: never handed to traders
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
      Traders may change this (all roles)
    </label>
  );
}

const PRECOMMIT = 'discipline.precommit.enabled';

/** Shown above the trader's settings while the admin has pre-commitment on for their role. */
export function PrecommitNotice({ views }: { views: SettingView[] }) {
  const on = views.find((v) => v.definition.key === PRECOMMIT)?.scopes[0]?.value === 'true';
  return on ? (
    <Alert tone="info">
      Pre-commitment is on for your role. A stricter change applies at once; a change that takes
      more risk applies from the next day at 00:00 IST, so a decision made in the heat of a trading
      day cannot loosen your rules until tomorrow.
    </Alert>
  ) : null;
}
