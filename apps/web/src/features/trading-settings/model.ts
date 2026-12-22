/**
 * order-service trading settings (SettingsDtos), and the pure helpers both settings screens use.
 * Values travel as text in their stored form: "2.5", "6", "true", "PER_BROKER".
 *
 * There are no built-in values: the admin sets each setting per role (Trading defaults), and a
 * trader may set their own value on top where the admin allows it. A setting nobody set is empty
 * (null), and a trader whose role has empty rules cannot trade.
 */
export type Category = 'RISK' | 'EXPOSURE' | 'BEHAVIOUR' | 'STRATEGY' | 'EXECUTION';
export type ValueType = 'DECIMAL' | 'INTEGER' | 'BOOLEAN' | 'CHOICE';
/** Where a value comes from: the trader's own, or the admin's value for one of their roles. */
export type Source = 'USER' | 'ROLE';

export interface Definition {
  key: string;
  category: Category;
  label: string;
  description: string;
  valueType: ValueType;
  unit: string | null;
  choices: string[];
  minValue: number | null;
  maxValue: number | null;
  /** Limits of the admin's values only (the guard rail); a trader's own value may go beyond. */
  guardMin: number | null;
  guardMax: number | null;
  scopeType: 'GLOBAL' | 'BROKER';
  traderOverridable: boolean;
  loosening: 'UP' | 'DOWN' | 'NONE';
  displayOrder: number;
  version: number;
}

export interface Pending {
  value: string | null;
  effectiveFrom: string;
}

/** A setting at one scope: '*' (all brokers) or a broker code. */
export interface ScopeValue {
  scope: string;
  /** What applies now; null when nobody set it. */
  value: string | null;
  source: Source | null;
  sourceScope: string | null;
  /** The role whose value applies (source ROLE). */
  sourceRole: string | null;
  /** Set at exactly this scope by the screen's owner (the trader, or the role being edited). */
  ownValue: string | null;
  /** What applies if ownValue is cleared; null when that would leave it empty. */
  inherited: string | null;
  inheritedSource: Source | null;
  inheritedRole: string | null;
  /** A saved change that has not started yet (pre-commitment: a looser change waits a day). */
  pending: Pending | null;
}

/** A role as auth-service lists it (GET /api/admin/roles), as far as these screens need it. */
export interface RoleOption {
  code: string;
  name: string;
  permissions: string[];
}

/** The permission that lets a role's users set their own trading rules. */
export const SETTINGS_OWN = 'settings:own';
/** The permission that lets a role set the trading rules of every role (the admin). */
export const SETTINGS_DEFAULTS = 'settings:defaults';

export interface SettingView {
  definition: Definition;
  scopes: ScopeValue[];
}

export interface BrokerOption {
  code: string;
  name: string;
}

export const ALL = '*';
export const DAILY_LOSS_SCOPE = 'risk.dailyLoss.scope';
export const DAILY_LOSS = 'risk.dailyLoss.percent';

export const CATEGORIES: { id: Category; title: string; description: string }[] = [
  { id: 'RISK', title: 'Risk', description: 'How much may be lost: per trade, per day, per week.' },
  { id: 'EXPOSURE', title: 'Exposure', description: 'How much may be open at once.' },
  {
    id: 'BEHAVIOUR',
    title: 'Behaviour',
    description: 'Guards against over-trading and revenge trading.',
  },
  { id: 'STRATEGY', title: 'Strategies', description: 'Which kinds of strategy may run.' },
  { id: 'EXECUTION', title: 'Execution', description: 'Checks on every order before it is sent.' },
];

const CHOICE_LABELS: Record<string, string> = {
  ALL_BROKERS: 'One limit for all brokers',
  PER_BROKER: 'A limit per broker',
};

export function choiceLabel(choice: string): string {
  return CHOICE_LABELS[choice] ?? choice;
}

const UNIT_SUFFIX: Record<string, string> = {
  PERCENT: '%',
  MINUTES: 'min',
  SECONDS: 's',
  RATIO: '×',
};

export function unitSuffix(definition: Pick<Definition, 'unit'>): string {
  return definition.unit ? (UNIT_SUFFIX[definition.unit] ?? '') : '';
}

/** "2%", "15 min", "1.5×", "On", "One limit for all brokers". */
export function formatValue(
  definition: Pick<Definition, 'valueType' | 'unit'>,
  value: string | null,
): string {
  if (value === null) return '—';
  switch (definition.valueType) {
    case 'BOOLEAN':
      return value === 'true' ? 'On' : 'Off';
    case 'CHOICE':
      return choiceLabel(value);
    default: {
      const suffix = unitSuffix(definition);
      if (suffix === '%' || suffix === '×') return `${value}${suffix}`;
      return suffix ? `${value} ${suffix}` : value;
    }
  }
}

/** "Trader" for ROLE_TRADER, "Risk desk" for ROLE_RISK_DESK; the name from the roles list wins. */
export function roleName(code: string | null, roles?: RoleOption[]): string {
  if (!code) return '';
  const known = roles?.find((r) => r.code === code)?.name;
  if (known) return known;
  const words = code
    .replace(/^ROLE_/, '')
    .toLowerCase()
    .replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The tag on a trader's value: whose value binds them.
 * "Yours", "Yours (all brokers)", "Admin · Trader role", "Not set".
 */
export function sourceLabel(
  source: Source | null,
  sourceRole: string | null,
  sourceScope?: string | null,
  scope?: string,
): string {
  const fromAll =
    scope !== undefined && scope !== ALL && sourceScope === ALL ? ' (all brokers)' : '';
  switch (source) {
    case 'USER':
      return `Yours${fromAll}`;
    case 'ROLE':
      return `Admin · ${roleName(sourceRole)} role${fromAll}`;
    default:
      return 'Not set';
  }
}

/**
 * Who may change a setting: the admin always; and, when traders may change it, every role
 * whose users may set their own rules. "Admin, Trader" or "Admin only".
 */
export function whoCanChange(
  definition: Pick<Definition, 'traderOverridable'>,
  roles: RoleOption[],
): string {
  if (!definition.traderOverridable) return 'Admin only';
  // Roles that set the defaults are the admin already.
  const own = roles
    .filter(
      (r) => r.permissions.includes(SETTINGS_OWN) && !r.permissions.includes(SETTINGS_DEFAULTS),
    )
    .map((r) => r.name);
  return own.length > 0 ? `Admin, ${own.join(', ')}` : 'Admin only';
}

/** Settings a trader needs before they can trade, still empty at all brokers (labels). */
export function missingRules(views: SettingView[]): string[] {
  return views
    .filter((v) => v.definition.valueType !== 'BOOLEAN')
    .filter((v) => (v.scopes.find((s) => s.scope === ALL)?.value ?? null) === null)
    .map((v) => v.definition.label);
}

/** "1 to 5%" style range text, or null when unbounded. */
export function rangeText(
  definition: Pick<Definition, 'valueType' | 'unit'>,
  min: number | null,
  max: number | null,
): string | null {
  if (min === null && max === null) return null;
  if (min !== null && max !== null) {
    return `${min} to ${formatValue(definition, String(max))}`;
  }
  return min !== null
    ? `at least ${formatValue(definition, String(min))}`
    : `at most ${formatValue(definition, String(max))}`;
}

/** Client-side check before saving; the server checks again and has the last word. */
export function checkValue(
  definition: Definition,
  raw: string,
  asRoleValue: boolean,
): string | null {
  const text = raw.trim();
  if (definition.valueType === 'BOOLEAN' || definition.valueType === 'CHOICE') return null;
  if (text === '' || Number.isNaN(Number(text))) return 'Enter a number.';
  const number = Number(text);
  if (definition.valueType === 'INTEGER' && !Number.isInteger(number)) {
    return 'Enter a whole number.';
  }
  const outside = (min: number | null, max: number | null) =>
    (min !== null && number < min) || (max !== null && number > max);
  if (outside(definition.minValue, definition.maxValue)) {
    return `Must be ${rangeText(definition, definition.minValue, definition.maxValue)}.`;
  }
  if (asRoleValue && outside(definition.guardMin, definition.guardMax)) {
    return `The admin's value must be ${rangeText(definition, definition.guardMin, definition.guardMax)}.`;
  }
  return null;
}

/**
 * Which brokers get their own row. A per-broker setting lists every broker; the daily loss limit
 * lists them only while the trader (or the role) chose "a limit per broker".
 */
export function brokerScopesShown(
  view: SettingView,
  views: SettingView[],
  brokers: BrokerOption[],
): BrokerOption[] {
  if (view.definition.scopeType !== 'BROKER') return [];
  if (view.definition.key === DAILY_LOSS) {
    const scope = views.find((v) => v.definition.key === DAILY_LOSS_SCOPE)?.scopes[0]?.value;
    if (scope !== 'PER_BROKER') return [];
  }
  return brokers;
}

export function scopeOf(view: SettingView, scope: string): ScopeValue | undefined {
  return view.scopes.find((s) => s.scope === scope);
}
