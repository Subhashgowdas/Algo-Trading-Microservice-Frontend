import { describe, expect, it } from 'vitest';

import {
  availabilitySummary,
  combinedStatus,
  isUsable,
  listSentence,
  MODULES,
  moduleById,
  roadmap,
} from './modules';

describe('module registry', () => {
  it('has unique ids', () => {
    const ids = MODULES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('fills whole rows of the six-column grid', () => {
    const total = MODULES.reduce((sum, m) => sum + m.span, 0);
    expect(total % 6).toBe(0);
  });

  it('throws for an unknown id rather than rendering a blank card', () => {
    expect(() => moduleById('nope' as never)).toThrow();
  });
});

describe('combinedStatus', () => {
  it('is the furthest-off status of the parts', () => {
    expect(combinedStatus(['risk'])).toBe('live');
    expect(combinedStatus(['risk', 'execution'])).toBe('beta');
    expect(combinedStatus(['risk', 'news'])).toBe('soon');
    expect(combinedStatus(['news', 'research'])).toBe('planned');
  });
});

describe('roadmap', () => {
  it('lists every module exactly once', () => {
    const titles = roadmap().flatMap((column) => column.items.map((i) => i.title));
    for (const m of MODULES) expect(titles.filter((t) => t === m.title)).toHaveLength(1);
  });

  it('puts only usable items under "Available now"', () => {
    const [now, next, later] = roadmap();
    expect(now?.items.every((i) => isUsable(i.status))).toBe(true);
    expect(next?.items.every((i) => i.status === 'soon')).toBe(true);
    expect(later?.items.every((i) => i.status === 'planned')).toBe(true);
  });
});

describe('wording', () => {
  it('joins lists in plain English', () => {
    expect(listSentence([])).toBe('');
    expect(listSentence(['a'])).toBe('a');
    expect(listSentence(['a', 'b'])).toBe('a and b');
    expect(listSentence(['a', 'b', 'c'])).toBe('a, b and c');
  });

  it('never calls a coming-soon module available', () => {
    const summary = availabilitySummary();
    const soon = MODULES.filter((m) => !isUsable(m.status));
    for (const m of soon) expect(summary.banner).not.toContain(m.short);
    expect(summary.faq).toMatch(/^Available now: /);
  });
});
