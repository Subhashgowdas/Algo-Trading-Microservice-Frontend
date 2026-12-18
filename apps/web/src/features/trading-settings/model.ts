/**
 * order-service trading settings (SettingsDtos), and the pure helpers both settings screens use.
 * Values travel as text in their stored form: "2.5", "6", "true", "PER_BROKER".
 */
export type Category = 'RISK' | 'EXPOSURE' | 'BEHAVIOUR' | 'STRATEGY' | 'EXECUTION';
export type ValueType = 'DECIMAL' | 'INTEGER' | 'BOOLEAN' | 'CHOICE';
export type Source = 'USER' | 'PLATFORM' | 'DEFAULT';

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
  /** Limits of the platform default only (the admin's guard rail). */
  guardMin: number | null;
  guardMax: number | null;
  defaultValue: string;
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
  value: string;
  source: Source;
  sourceScope: string | null;
  /** Set at exactly this scope by the screen's level (the trader, or the platform). */
  ownValue: string | null;
  /** What applies if ownValue is cleared. */
  inherited: string;
  inheritedSource: Source;
  pending: Pending | null;
}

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

export function sourceLabel(source: Source, scope?: string | null): string {
  const where = scope && scope !== ALL ? ` (${scope})` : '';
  switch (source) {
    case 'USER':
      return scope && scope !== ALL ? `Yours for ${scope}` : 'Yours';
    case 'PLATFORM':
      return `Platform default${where}`;
    case 'DEFAULT':
      return 'Built-in default';
  }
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
  asPlatformDefault: boolean,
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
  if (asPlatformDefault && outside(definition.guardMin, definition.guardMax)) {
    return `The platform default must be ${rangeText(definition, definition.guardMin, definition.guardMax)}.`;
  }
  return null;
}

/**
 * Which brokers get their own row. A per-broker setting lists every broker; the daily loss limit
 * lists them only while the trader (or platform) chose "a limit per broker".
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
