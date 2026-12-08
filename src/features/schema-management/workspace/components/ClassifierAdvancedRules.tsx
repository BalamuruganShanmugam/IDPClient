import { useState } from 'react';


// Advanced rules in classifier.json. They help when field-based scoring is not enough (for example a receipt with no
// invoice number, vendor or date). Stored in the server ClassifierDefinition shape:
// keywords: [{ term, weight? }], regexPatterns: [string], examplePhrases: [string]. The server runs classification;
// "Try it" here only previews which rules match a pasted text.
type Rec = Record<string, unknown>;
export type AdvancedRules = { keywords: string[]; regexPatterns: string[]; examplePhrases: string[] };

const isRec = (value: unknown): value is Rec => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function readStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function readAdvancedRules(content: unknown): AdvancedRules {
  const c = isRec(content) ? content : {};
  const keywords = Array.isArray(c.keywords)
    ? c.keywords.map((item) => (typeof item === 'string' ? item : isRec(item) && typeof item.term === 'string' ? item.term : '')).filter((term) => term !== '')
    : [];
  return {
    keywords,
    regexPatterns: readStringList(c.regexPatterns),
    examplePhrases: readStringList(c.examplePhrases),
  };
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

function regexError(pattern: string): string | null {
  try {
    new RegExp(pattern);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Invalid regular expression.';
  }
}

export function validateAdvancedRules(content: unknown): string[] {
  const rules = readAdvancedRules(content);
  const errors: string[] = [];
  rules.regexPatterns.forEach((pattern, index) => {
    if (!pattern.trim()) {
      errors.push(`Pattern ${index + 1} cannot be empty.`);
    } else {
      const err = regexError(pattern);
      if (err) errors.push(`Pattern ${index + 1} is invalid: ${err}`);
    }
  });
  rules.examplePhrases.forEach((phrase, index) => {
    if (!phrase.trim()) errors.push(`Example phrase ${index + 1} cannot be empty.`);
  });
  return errors;
}

function tryRules(rules: AdvancedRules, sample: string): { keywords: string[]; patterns: string[]; phrases: string[] } {
  const lower = sample.toLowerCase();
  const keywords = rules.keywords.filter((k) => lower.includes(k.toLowerCase()));
  const patterns = rules.regexPatterns.filter((p) => {
    if (!p.trim() || regexError(p)) return false;
    try { return new RegExp(p, 'i').test(sample); } catch { return false; }
  });
  const phrases = rules.examplePhrases.filter((p) => p.trim() && lower.includes(p.trim().toLowerCase()));
  return { keywords, patterns, phrases };
}

const sectionStyle = { marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' } as const;
const input = { border: '1px solid #e1e8f0', borderRadius: 8, padding: '6px 8px', background: '#f4f7fb' } as const;
const removeStyle = { padding: '4px 8px' } as const;

export function ClassifierAdvancedRules({ content, documentType, editable, onChange }: {
  content: unknown; documentType: string; editable: boolean; onChange: (next: Rec) => void;
}) {
  const rules = readAdvancedRules(content);
  const [keyword, setKeyword] = useState('');
  const [sample, setSample] = useState('');
  const [result, setResult] = useState<{ keywords: string[]; patterns: string[]; phrases: string[] } | null>(null);
  const write = (next: Partial<AdvancedRules>) => onChange(withAdvancedRules(content, { ...rules, ...next }));

  function editList(key: 'regexPatterns' | 'examplePhrases', index: number, value: string) {
    write({ [key]: rules[key].map((item, i) => (i === index ? value : item)) });
  }

  function removeFrom(key: 'regexPatterns' | 'examplePhrases', index: number) {
    write({ [key]: rules[key].filter((_, i) => i !== index) });
  }

  function addKeyword() {
    const term = keyword.trim();
    if (!term || rules.keywords.some((item) => item.toLowerCase() === term.toLowerCase())) { setKeyword(''); return; }
    write({ keywords: [...rules.keywords, term] });
    setKeyword('');
  }
  return (
    <section aria-label="Advanced Rules" style={sectionStyle}>
      <h3>Advanced Rules</h3>
      <p className="note">Add keywords that help recognise a <b>{documentType || 'document'}</b> when the fields alone are not enough.</p>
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
