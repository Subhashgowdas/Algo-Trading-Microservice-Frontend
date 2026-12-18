/**
 * Broker metadata admin: the shapes of broker-service's /api/v1/admin/brokers API and the draft an
 * admin edits. A draft lives only in this browser (localStorage) until it is published.
 */
export type BrokerStatus = 'ACTIVE' | 'INACTIVE';

export interface BrokerMetadataDocument {
  brokerCode: string;
  displayName: string;
  baseUrl: string;
  authUrl: string;
  status: BrokerStatus;
  endpoints: unknown;
  capabilities: unknown;
  dictionary: unknown;
  fieldRules: unknown;
  rateLimits: unknown;
  credentialFields: unknown;
}

export interface BrokerListItem {
  brokerCode: string;
  displayName: string;
  status: string;
  version: number;
  updatedAt: string;
}

export interface BrokerMetadataView {
  document: BrokerMetadataDocument;
  version: number;
  updatedAt: string;
}

export interface Problem {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  problems: Problem[];
}

export interface HistoryItem {
  version: number;
  note: string;
  publishedBy: number;
  publishedAt: string;
}

export interface HistoryEntry {
  item: HistoryItem;
  document: BrokerMetadataDocument;
}

/** The JSON parts, edited as text. */
export const JSON_SECTIONS = [
  'credentialFields',
  'endpoints',
  'capabilities',
  'dictionary',
  'fieldRules',
  'rateLimits',
] as const;
export type JsonSection = (typeof JSON_SECTIONS)[number];

export interface Draft {
  brokerCode: string;
  displayName: string;
  baseUrl: string;
  authUrl: string;
  status: BrokerStatus;
  json: Record<JsonSection, string>;
  /** The published version this draft started from (0: a new broker). */
  baseVersion: number;
}

export function toDraft(doc: BrokerMetadataDocument, baseVersion: number): Draft {
  return {
    brokerCode: doc.brokerCode,
    displayName: doc.displayName,
    baseUrl: doc.baseUrl,
    authUrl: doc.authUrl,
    status: doc.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    json: Object.fromEntries(
      JSON_SECTIONS.map((s) => [s, JSON.stringify(doc[s] ?? {}, null, 2)]),
    ) as Record<JsonSection, string>,
    baseVersion,
  };
}

export function newBrokerDraft(code: string): Draft {
  return toDraft(
    {
      brokerCode: code,
      displayName: '',
      baseUrl: 'https://',
      authUrl: 'https://',
      status: 'INACTIVE',
      endpoints: {},
      capabilities: {},
      dictionary: {},
      fieldRules: {},
      rateLimits: {},
      credentialFields: [
        { name: 'apiKey', label: 'API key', secret: false, required: true, maxLength: 64 },
        { name: 'apiSecret', label: 'API secret', secret: true, required: true, maxLength: 128 },
      ],
    },
    0,
  );
}

/** The draft as a document, or the sections whose JSON does not parse. */
export function toDocument(
  draft: Draft,
): { ok: true; document: BrokerMetadataDocument } | { ok: false; problems: Problem[] } {
  const parsed: Partial<Record<JsonSection, unknown>> = {};
  const problems: Problem[] = [];
  for (const section of JSON_SECTIONS) {
    try {
      parsed[section] = JSON.parse(draft.json[section]) as unknown;
    } catch (error) {
      problems.push({
        path: section,
        message: `Not valid JSON: ${error instanceof Error ? error.message : 'parse error'}`,
      });
    }
  }
  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    document: {
      brokerCode: draft.brokerCode.trim().toUpperCase(),
      displayName: draft.displayName,
      baseUrl: draft.baseUrl,
      authUrl: draft.authUrl,
      status: draft.status,
      endpoints: parsed.endpoints,
      capabilities: parsed.capabilities,
      dictionary: parsed.dictionary,
      fieldRules: parsed.fieldRules,
      rateLimits: parsed.rateLimits,
      credentialFields: parsed.credentialFields,
    },
  };
}

/** Every field as text, for comparing a draft with the live version section by section. */
export function sectionsOf(draft: Draft): Record<string, string> {
  return {
    displayName: draft.displayName,
    baseUrl: draft.baseUrl,
    authUrl: draft.authUrl,
    status: draft.status,
    ...draft.json,
  };
}

const draftKey = (code: string) => `algotrade:metadata-draft:${code}`;

export function loadDraft(code: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(code));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: Draft): void {
  try {
    localStorage.setItem(draftKey(draft.brokerCode), JSON.stringify(draft));
  } catch {
    // storage full or blocked: the draft lives on in memory until the page closes
  }
}

export function discardDraft(code: string): void {
  try {
    localStorage.removeItem(draftKey(code));
  } catch {
    // ignore
  }
}
