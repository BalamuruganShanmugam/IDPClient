import { useState } from 'react';
import { ModalShell } from '../../catalog/components/ModalShell';

export const CLASSIFIER_RULE_TYPES = ['ContainsText', 'StartsWith', 'EndsWith', 'Regex', 'FileName'] as const;
export type ClassifierRuleType = (typeof CLASSIFIER_RULE_TYPES)[number];
export type ClassifierRule = { type: string; value: string; [extra: string]: unknown };

const RULE_TYPE_LABELS: Record<ClassifierRuleType, string> = {
  ContainsText: 'Contains Text',
  StartsWith: 'Starts With',
  EndsWith: 'Ends With',
  Regex: 'Regex',
  FileName: 'File Name',
};
const MAX_VALUE_LENGTH = 500;

export type RuleErrors = { type?: string; value?: string };

export function validateRule(rule: ClassifierRule): RuleErrors {
  const errors: RuleErrors = {};
  const type = String(rule.type ?? '').trim();
  const value = String(rule.value ?? '');
  if (!type) errors.type = 'Rule Type is required.';
  else if (!CLASSIFIER_RULE_TYPES.includes(type as ClassifierRuleType)) errors.type = 'Rule Type is not supported.';
  if (!value.trim()) errors.value = 'Rule Value is required.';
  else if (value.length > MAX_VALUE_LENGTH) errors.value = `Rule Value must be ${MAX_VALUE_LENGTH} characters or fewer.`;
  else if (type === 'Regex') {
    try { new RegExp(value); } catch { errors.value = 'Rule Value must be a valid regular expression.'; }
  } else if (type === 'FileName' && /[\\/]/.test(value)) {
    errors.value = 'File Name must not contain path separators.';
  }
  return errors;
}

/** Classifier-level validation used inline and before save. */
export function validateClassifierRules(rules: ClassifierRule[]): { summary: string[]; perRule: RuleErrors[] } {
  const perRule = rules.map(validateRule);
  const summary: string[] = [];
  if (rules.length === 0) summary.push('At least one classifier rule is required.');
  perRule.forEach((errors, index) => {
    if (errors.type) summary.push(`Rule ${index + 1}: ${errors.type}`);
    if (errors.value) summary.push(`Rule ${index + 1}: ${errors.value}`);
  });
  return { summary, perRule };
}

export function readClassifierRules(content: unknown): ClassifierRule[] {
  const rules = (content as { rules?: unknown } | null)?.rules;
  return Array.isArray(rules) ? (rules as ClassifierRule[]) : [];
}

const EMPTY_RULE: ClassifierRule = { type: '', value: '' };

export function ClassifierRulesPanel({ rules, onChange }: { rules: ClassifierRule[]; onChange: (rules: ClassifierRule[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<ClassifierRule>(EMPTY_RULE);
  const [draftTouched, setDraftTouched] = useState(false);

  const { summary, perRule } = validateClassifierRules(rules);
  const draftErrors = validateRule(draft);
  const showDraftErrors = draftTouched;

  function openAdd() { setDraft(EMPTY_RULE); setDraftTouched(false); setAdding(true); }
  function closeAdd() { setAdding(false); setDraft(EMPTY_RULE); setDraftTouched(false); }
  function confirmAdd() {
    setDraftTouched(true);
    if (draftErrors.type || draftErrors.value) return;
    onChange([...rules, { type: draft.type, value: draft.value.trim() }]);
    closeAdd();
  }
  function updateRule(index: number, patch: Partial<ClassifierRule>) {
    onChange(rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));
  }
  function removeRule(index: number) {
    onChange(rules.filter((_, i) => i !== index));
  }

  const typeOptions = (includeBlank: boolean) => (
    <>
      {includeBlank && <option value="">Select rule type</option>}
      {CLASSIFIER_RULE_TYPES.map((type) => <option key={type} value={type}>{RULE_TYPE_LABELS[type]}</option>)}
    </>
  );

  return (
    <div className="schema-editor__classifier">
      {rules.length === 0 ? (
        <section className="schema-editor__empty" aria-label="Classifier rules empty state">
          <p><strong>No Classifier Rules</strong></p>
          <p>Create a classifier rule to enable document classification.</p>
          <button type="button" className="e-btn e-primary" onClick={openAdd}>Add Rule</button>
        </section>
      ) : (
        <>
          <div className="schema-editor__panel-actions">
            <button type="button" className="e-btn e-primary" onClick={openAdd}>Add Rule</button>
          </div>
          {summary.length > 0 && (
            <ul aria-label="Classifier validation summary" className="note" style={{ color: '#b91c1c', margin: '8px 0' }}>
              {summary.map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
          <div style={{ overflowX: 'auto' }}>
            <table role="grid" aria-label="Classifier rules" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Rule Type', 'Rule Value', 'Actions'].map((header) => (
                    <th key={header} scope="col" style={{ textAlign: 'left', padding: '8px 16px', borderBottom: '1px solid #e5e7eb' }}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rules.map((rule, index) => (
                  <tr key={index} style={{ borderBottom: '1px solid #e5e7eb', verticalAlign: 'top' }}>
                    <td className="e-rowcell" style={{ width: 220 }}>
                      <select
                        className="e-input"
                        aria-label={`Rule Type for rule ${index + 1}`}
                        aria-invalid={Boolean(perRule[index].type)}
                        value={String(rule.type ?? '')}
                        onChange={(event) => updateRule(index, { type: event.target.value })}
                      >
                        {typeOptions(true)}
                        {rule.type && !CLASSIFIER_RULE_TYPES.includes(rule.type as ClassifierRuleType) && <option value={String(rule.type)}>{String(rule.type)}</option>}
                      </select>
                      {perRule[index].type && <div className="note" style={{ color: '#b91c1c' }}>{perRule[index].type}</div>}
                    </td>
                    <td className="e-rowcell">
                      <input
                        className="e-input mono"
                        aria-label={`Rule Value for rule ${index + 1}`}
                        aria-invalid={Boolean(perRule[index].value)}
                        value={String(rule.value ?? '')}
                        onChange={(event) => updateRule(index, { value: event.target.value })}
                      />
                      {perRule[index].value && <div className="note" style={{ color: '#b91c1c' }}>{perRule[index].value}</div>}
                    </td>
                    <td className="e-rowcell" style={{ width: 110, textAlign: 'center' }}>
                      <button type="button" className="e-btn e-outline" aria-label={`Delete rule ${index + 1}`} onClick={() => removeRule(index)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {adding && (
        <ModalShell label="Add Rule dialog" width="520px">
          <h2>Add Rule</h2>
          <div style={{ display: 'grid', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span>Rule Type *</span>
              <select
                className="e-input"
                aria-label="Rule Type"
                aria-invalid={showDraftErrors && Boolean(draftErrors.type)}
                value={draft.type}
                onChange={(event) => { setDraft((current) => ({ ...current, type: event.target.value })); setDraftTouched(true); }}
              >
                {typeOptions(true)}
              </select>
              {showDraftErrors && draftErrors.type && <span className="note" style={{ color: '#b91c1c' }}>{draftErrors.type}</span>}
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span>Rule Value *</span>
              <input
                className="e-input"
                aria-label="Rule Value"
                aria-invalid={showDraftErrors && Boolean(draftErrors.value)}
                value={draft.value}
                onChange={(event) => { setDraft((current) => ({ ...current, value: event.target.value })); setDraftTouched(true); }}
              />
              {showDraftErrors && draftErrors.value && <span className="note" style={{ color: '#b91c1c' }}>{draftErrors.value}</span>}
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
            <button type="button" className="e-btn e-outline" onClick={closeAdd}>Cancel</button>
            <button type="button" className="e-btn e-primary" onClick={confirmAdd}>Add</button>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
