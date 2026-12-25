import { describe, expect, it } from 'vitest';

import { hasChanges, lineDiff } from './line-diff';

describe('lineDiff', () => {
  it('marks added and removed lines and keeps the rest', () => {
    expect(lineDiff('a\nb\nc', 'a\nx\nc')).toEqual([
      { kind: 'same', text: 'a' },
      { kind: 'removed', text: 'b' },
      { kind: 'added', text: 'x' },
      { kind: 'same', text: 'c' },
    ]);
  });

  it('finds no change in equal text', () => {
    expect(hasChanges(lineDiff('{\n  "a": 1\n}', '{\n  "a": 1\n}'))).toBe(false);
    expect(hasChanges(lineDiff('', 'new'))).toBe(true);
  });
});
