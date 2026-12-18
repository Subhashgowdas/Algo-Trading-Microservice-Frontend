import { describe, expect, it } from 'vitest';

import {
  type Definition,
  type SettingView,
  brokerScopesShown,
  checkValue,
  formatValue,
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
  defaultValue: '2',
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
  it('lets a trader go below the guard rail but not the platform default', () => {
    expect(checkValue(riskPerTrade, '0.5', false)).toBeNull();
    expect(checkValue(riskPerTrade, '0.5', true)).toMatch(/platform default must be 1 to 5%/);
    expect(checkValue(riskPerTrade, '11', false)).toMatch(/0.1 to 10%/);
    expect(checkValue(riskPerTrade, 'x', false)).toBe('Enter a number.');
  });
});

describe('brokerScopesShown', () => {
  const brokers = [
    { code: 'ZERODHA', name: 'Zerodha' },
    { code: 'FYERS', name: 'Fyers' },
  ];
  const view = (key: string, scopeType: 'GLOBAL' | 'BROKER', value = ''): SettingView => ({
    definition: { ...riskPerTrade, key, scopeType },
    scopes: [
      {
        scope: '*',
        value,
        source: 'DEFAULT',
        sourceScope: null,
        ownValue: null,
        inherited: value,
        inheritedSource: 'DEFAULT',
        pending: null,
      },
    ],
  });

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
