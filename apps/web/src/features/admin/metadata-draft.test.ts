import { describe, expect, it } from 'vitest';

import { newBrokerDraft, toDocument, toDraft } from './metadata-draft';

describe('metadata drafts', () => {
  it('round-trips a document through a draft', () => {
    const draft = newBrokerDraft('fyers');
    draft.displayName = 'Fyers';
    const result = toDocument(draft);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.brokerCode).toBe('FYERS');
      expect(toDraft(result.document, 0).json.credentialFields).toContain('"apiKey"');
    }
  });

  it('names the sections whose JSON does not parse', () => {
    const draft = newBrokerDraft('FYERS');
    draft.json.credentialFields = '[{ "name": ';
    const result = toDocument(draft);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems.map((p) => p.path)).toEqual(['credentialFields']);
  });
});
