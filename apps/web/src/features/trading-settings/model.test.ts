import { describe, expect, it } from 'vitest';

import {
  type Definition,
  type SettingView,
  brokerScopesShown,
  checkValue,
  formatValue,
  missingRules,
  roleName,
  sourceLabel,
  whoCanChange,
} from './model';

const riskPerTrade: Definition = {
  key: 'risk.perTrade.percent',
  category: 'RISK',
  label: 'Risk per trade',
  description: '',
  valueType: 'DECIMAL',
  unit: 'PERCENT',
  choices: [],
  minValue: 0.1,
  maxValue: 10,
  guardMin: 1,
  guardMax: 5,
  scopeType: 'GLOBAL',
  traderOverridable: true,
  loosening: 'UP',
  displayOrder: 10,
  version: 0,
};

describe('formatValue', () => {
  it('shows units the way traders read them', () => {
    expect(formatValue(riskPerTrade, '2.5')).toBe('2.5%');
    expect(formatValue({ valueType: 'INTEGER', unit: 'MINUTES' }, '15')).toBe('15 min');
    expect(formatValue({ valueType: 'DECIMAL', unit: 'RATIO' }, '1.5')).toBe('1.5×');
    expect(formatValue({ valueType: 'BOOLEAN', unit: null }, 'false')).toBe('Off');
    expect(formatValue({ valueType: 'CHOICE', unit: null }, 'PER_BROKER')).toBe(
      'A limit per broker',
    );
  });
});

describe('checkValue', () => {
  it('lets a trader go below the guard rail but not the admin', () => {
    expect(checkValue(riskPerTrade, '0.5', false)).toBeNull();
    expect(checkValue(riskPerTrade, '0.5', true)).toMatch(/admin's value must be 1 to 5%/);
    expect(checkValue(riskPerTrade, '11', false)).toMatch(/0.1 to 10%/);
    expect(checkValue(riskPerTrade, 'x', false)).toBe('Enter a number.');
  });
});

function viewOf(definition: Definition, value: string | null): SettingView {
  return {
    definition,
    scopes: [
      {
        scope: '*',
        value,
        source: value === null ? null : 'ROLE',
        sourceScope: value === null ? null : '*',
        sourceRole: value === null ? null : 'ROLE_TRADER',
        ownValue: null,
        inherited: value,
        inheritedSource: value === null ? null : 'ROLE',
        inheritedRole: value === null ? null : 'ROLE_TRADER',
        pending: null,
      },
    ],
  };
}

describe('roles', () => {
  const roles = [
    { code: 'ROLE_ADMIN', name: 'Admin', permissions: ['settings:defaults', 'settings:own'] },
    { code: 'ROLE_TRADER', name: 'Trader', permissions: ['settings:own', 'broker:trade'] },
    { code: 'ROLE_USER', name: 'User', permissions: ['profile'] },
  ];

  it('names a role from its code when the list does not have it', () => {
    expect(roleName('ROLE_TRADER')).toBe('Trader');
    expect(roleName('ROLE_RISK_DESK')).toBe('Risk desk');
    expect(
      roleName('ROLE_TRADER', [{ code: 'ROLE_TRADER', name: 'Day trader', permissions: [] }]),
    ).toBe('Day trader');
  });

  it('tags a value with whose it is, never a built-in default', () => {
    expect(sourceLabel('USER', null, '*', '*')).toBe('Yours');
    expect(sourceLabel('USER', null, '*', 'ZERODHA')).toBe('Yours (all brokers)');
    expect(sourceLabel('ROLE', 'ROLE_TRADER', '*', '*')).toBe('Admin · Trader role');
    expect(sourceLabel(null, null)).toBe('Not set');
  });

  it('says who may change a setting', () => {
    expect(whoCanChange({ traderOverridable: true }, roles)).toBe('Admin, Trader');
    expect(whoCanChange({ traderOverridable: false }, roles)).toBe('Admin only');
    expect(whoCanChange({ traderOverridable: true }, [roles[2]!])).toBe('Admin only');
  });

  it('lists the rules still empty', () => {
    expect(
      missingRules([
        viewOf(riskPerTrade, null),
        viewOf({ ...riskPerTrade, label: 'Cooldown' }, '15'),
      ]),
    ).toEqual(['Risk per trade']);
    expect(
      missingRules([
        viewOf({ ...riskPerTrade, valueType: 'BOOLEAN', label: 'Pre-commitment' }, null),
      ]),
    ).toEqual([]);
  });
});

describe('brokerScopesShown', () => {
  const brokers = [
    { code: 'ZERODHA', name: 'Zerodha' },
    { code: 'FYERS', name: 'Fyers' },
  ];
  const view = (key: string, scopeType: 'GLOBAL' | 'BROKER', value: string | null = null) =>
    viewOf({ ...riskPerTrade, key, scopeType }, value);

  it('lists brokers for the daily loss limit only when it is per broker', () => {
    const dailyLoss = view('risk.dailyLoss.percent', 'BROKER');
    expect(
      brokerScopesShown(
        dailyLoss,
        [view('risk.dailyLoss.scope', 'GLOBAL', 'ALL_BROKERS'), dailyLoss],
        brokers,
      ),
    ).toEqual([]);
    expect(
      brokerScopesShown(
        dailyLoss,
        [view('risk.dailyLoss.scope', 'GLOBAL', 'PER_BROKER'), dailyLoss],
        brokers,
      ),
    ).toEqual(brokers);
  });

  it('always lists brokers for other per-broker settings, never for global ones', () => {
    expect(
      brokerScopesShown(view('capital.deployable.percent', 'BROKER'), [], brokers),
    ).toHaveLength(2);
    expect(brokerScopesShown(view('risk.perTrade.percent', 'GLOBAL'), [], brokers)).toEqual([]);
  });
});
