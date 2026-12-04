import { useState } from 'react';

// Advanced rules in classifier.json. They help when field-based scoring is not enough (for example a receipt with no
// invoice number, vendor or date). Stored in the server ClassifierDefinition shape:
// keywords: [{ term, weight? }], regexPatterns: [string], examplePhrases: [string]. The server runs classification;
// "Try it" here only previews which rules match a pasted text, using the same whole-word matching as the server.
type Rec = Record<string, unknown>;
export type AdvancedRules = { keywords: string[]; regexPatterns: string[]; examplePhrases: string[] };

const isRec = (value: unknown): value is Rec => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);

/** Suggested rules per document type, taken from the Bold IDP prebuilt packs. */
const SUGGESTIONS: ReadonlyArray<{ match: RegExp; rules: AdvancedRules }> = [
  { match: /receipt/i, rules: { keywords: ['receipt', 'thank you', 'cash', 'subtotal', 'change', 'card ending'], regexPatterns: ['Receipt\\s*#?\\d+', '\\bVisa\\b|\\bMastercard\\b'], examplePhrases: ['Thank you for shopping', 'Please visit again'] } },
  { match: /invoice/i, rules: { keywords: ['invoice', 'bill to', 'invoice no', 'amount due', 'total due', 'tax'], regexPatterns: ['INV-\\d+', '\\bInvoice\\s*(No|#|Number)\\b'], examplePhrases: ['Please remit payment within 30 days', 'Invoice date'] } },
  { match: /lease/i, rules: { keywords: ['lease', 'landlord', 'tenant', 'premises', 'security deposit', 'monthly rent'], regexPatterns: ['Lease Agreement', '\\bLessor\\b|\\bLessee\\b'], examplePhrases: ['The Landlord leases to the Tenant'] } },
  { match: /contract|agreement/i, rules: { keywords: ['agreement', 'parties', 'term', 'termination', 'governing law', 'indemnification'], regexPatterns: ['This Agreement', '\\bwhereas\\b'], examplePhrases: ['entered into by and between', 'shall be governed by'] } },
  { match: /claim|insurance/i, rules: { keywords: ['claim', 'policy number', 'date of loss', 'claimant', 'insured', 'damage'], regexPatterns: ['Claim\\s*(No|Number)', 'Policy\\s*#?\\s*[A-Z0-9-]+'], examplePhrases: ['Details of the incident'] } },
  { match: /\bid\b|identity|passport/i, rules: { keywords: ['passport', 'identity', 'date of birth', 'nationality', 'expiry', 'id no'], regexPatterns: ['\\bDOB\\b', '[A-Z]{1,2}\\d{6,9}'], examplePhrases: ['Date of birth'] } },
];

export function suggestedRules(documentType: string): AdvancedRules | null {
  return SUGGESTIONS.find((item) => item.match.test(documentType))?.rules ?? null;
}

export function readAdvancedRules(content: unknown): AdvancedRules {
  const c = isRec(content) ? content : {};
  const keywords = Array.isArray(c.keywords)
    ? c.keywords.map((item) => (typeof item === 'string' ? item : isRec(item) && typeof item.term === 'string' ? item.term : '')).filter((term) => term !== '')
    : [];
  return { keywords, regexPatterns: strings(c.regexPatterns), examplePhrases: strings(c.examplePhrases) };
}

/** Writes the rules back. Keyword weights already stored are kept for keywords that remain. */
export function withAdvancedRules(content: unknown, rules: AdvancedRules): Rec {
  const c = isRec(content) ? content : {};
  const weights = new Map<string, unknown>();
  if (Array.isArray(c.keywords)) c.keywords.forEach((item) => { if (isRec(item) && typeof item.term === 'string' && item.weight != null) weights.set(item.term, item.weight); });
  return {
    ...c,
    keywords: rules.keywords.map((term) => (weights.has(term) ? { term, weight: weights.get(term) } : { term })),
    regexPatterns: rules.regexPatterns,
    examplePhrases: rules.examplePhrases,
  };
}

export function regexError(pattern: string): string {
  try { new RegExp(pattern, 'i'); return ''; } catch { return 'Not a valid regular expression.'; }
}

/** Problems that block saving the classifier. */
export function validateAdvancedRules(content: unknown): string[] {
  const rules = readAdvancedRules(content);
  const problems: string[] = [];
  if (rules.regexPatterns.some((pattern) => !pattern.trim())) problems.push('Remove or fill in empty patterns.');
  rules.regexPatterns.filter((pattern) => pattern.trim() && regexError(pattern)).forEach((pattern) => problems.push(`Pattern "${pattern}" is not a valid regular expression.`));
  if (rules.examplePhrases.some((phrase) => !phrase.trim())) problems.push('Remove or fill in empty example phrases.');
  return problems;
}

export type TryResult = { keywords: string[]; patterns: string[]; phrases: string[] };

/** Same text handling as the server: lower case, punctuation as spaces, so keywords and phrases match whole words only. */
const normalizeText = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean).join(' ');
const hasPhrase = (haystack: string, phrase: string) => { const needle = normalizeText(phrase); return needle !== '' && ` ${haystack} `.includes(` ${needle} `); };

export function tryRules(rules: AdvancedRules, sample: string): TryResult {
  const haystack = normalizeText(sample);
  return {
    keywords: rules.keywords.filter((keyword) => hasPhrase(haystack, keyword)),
    patterns: rules.regexPatterns.filter((pattern) => pattern.trim() && !regexError(pattern) && new RegExp(pattern, 'i').test(sample)),
    phrases: rules.examplePhrases.filter((phrase) => hasPhrase(haystack, phrase)),
  };
}

const sectionStyle = { marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' } as const;
const input = { border: '1px solid #e1e8f0', borderRadius: 8, padding: '6px 8px', background: '#f4f7fb' } as const;
const removeStyle = { color: '#c62828' } as const;

export function ClassifierAdvancedRules({ content, documentType, editable, onChange }: {
  content: unknown; documentType: string; editable: boolean; onChange: (next: Rec) => void;
}) {
  const rules = readAdvancedRules(content);
  const [keyword, setKeyword] = useState('');
  const suggestion = suggestedRules(documentType);
  const write = (next: Partial<AdvancedRules>) => onChange(withAdvancedRules(content, { ...rules, ...next }));
  const isEmpty = rules.keywords.length === 0;

  function addKeyword() {
    const term = keyword.trim();
    if (!term || rules.keywords.some((item) => item.toLowerCase() === term.toLowerCase())) { setKeyword(''); return; }
    write({ keywords: [...rules.keywords, term] });
    setKeyword('');
  }
  function useSuggestions() {
    if (!suggestion) return;
    const merge = (current: string[], extra: string[]) => [...current, ...extra.filter((item) => !current.some((value) => value.toLowerCase() === item.toLowerCase()))];
    write({ keywords: merge(rules.keywords, suggestion.keywords) });
  }

  return (
    <section aria-label="Advanced Rules" style={sectionStyle}>
      <h3>Advanced Rules</h3>
      <p className="note">Use these when the fields alone are not enough to recognise a <b>{documentType || 'document'}</b>, for example a receipt with no invoice number, vendor or date. Rules run first, so most documents never need the LLM.</p>
      {suggestion && (
        <div style={{ marginBottom: 8 }}>
          <button type="button" className="e-btn e-outline" disabled={!editable} onClick={useSuggestions}>Add suggested rules for {documentType}</button>
          {isEmpty && <span className="note" style={{ marginLeft: 8 }}>No advanced rules yet.</span>}
        </div>
      )}

      <h4 style={{ fontSize: 13, margin: '10px 0 6px' }}>Keywords</h4>
      <div className="chips" aria-label="Keywords" role="list" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {rules.keywords.length === 0 && <span className="note">No keywords yet.</span>}
        {rules.keywords.map((item) => (
          <span key={item} role="listitem" className="pill" style={{ background: '#eef3f9', color: '#5a6b7f', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {item}
            <button type="button" aria-label={`Remove ${item}`} disabled={!editable} style={{ border: 0, background: 'none', cursor: 'pointer', color: 'inherit' }}
              onClick={() => write({ keywords: rules.keywords.filter((value) => value !== item) })}>✕</button>
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input aria-label="New keyword" placeholder="Add a keyword" value={keyword} disabled={!editable} style={input}
          onChange={(event) => setKeyword(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addKeyword(); } }} />
        <button type="button" className="e-btn e-outline" disabled={!editable} onClick={addKeyword}>Add</button>
      </div>
    </section>
  );
}
