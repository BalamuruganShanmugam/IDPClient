import { validatePackage, type ValidationResult } from '../api/schemaValidationApi';

export type ValidationViewState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'completed'; result: ValidationResult }
  | { status: 'unavailable' }
  | { status: 'failed'; message: string };

export const IDLE_VALIDATION: ValidationViewState = { status: 'idle' };

export function ValidationPanel({ packageId, state, onChange, hasUnsavedChanges }: {
  packageId: string;
  state: ValidationViewState;
  onChange: (state: ValidationViewState) => void;
  hasUnsavedChanges: boolean;
}) {
  const running = state.status === 'running';

  async function run() {
    if (running) return;
    onChange({ status: 'running' });
    const outcome = await validatePackage(packageId);
    onChange(outcome);
  }

  const runButton = (label: string) => (
    <button type="button" className="e-btn e-primary" disabled={running} onClick={() => { void run(); }}>{label}</button>
  );

  return (
    <div className="schema-editor__validation" aria-label="Package validation">
      {hasUnsavedChanges && (
        <p className="note" role="status">Validation runs on the saved package. Your unsaved changes are not included until you save.</p>
      )}

      {state.status === 'idle' && (
        <section className="schema-editor__empty" aria-label="Validation empty state">
          <p><strong>Validation</strong></p>
          <p>Run package validation to verify schema, classifier, mappings and package readiness.</p>
          {runButton('Validate Package')}
        </section>
      )}

      {state.status === 'running' && (
        <p role="status" aria-live="polite">Validation in progress...</p>
      )}

      {state.status === 'unavailable' && (
        <section role="status" className="schema-editor__empty" aria-label="Validation unavailable">
          <p><strong>Validation is not available for this package yet.</strong></p>
          <p>Package validation APIs are not currently configured.</p>
          {runButton('Try again')}
        </section>
      )}

      {state.status === 'failed' && (
        <section role="alert" className="schema-editor__empty" aria-label="Validation failed">
          <p><strong>Validation could not be completed.</strong></p>
          <p>{state.message}</p>
          {runButton('Retry')}
        </section>
      )}

      {state.status === 'completed' && (
        <section aria-label="Validation results">
          <div className="schema-editor__panel-actions">{runButton('Validate Package')}</div>
          <div role="status" aria-label="Validation summary" style={{ margin: '8px 0' }}>
            <p><strong>Validation completed.</strong> {state.result.isValid ? 'The package passed validation.' : 'The package has validation errors.'}</p>
            <p>Errors: {state.result.errors.length}</p>
            <p>Warnings: {state.result.warnings.length}</p>
          </div>
          <section aria-label="Validation errors" style={{ margin: '8px 0' }}>
            <h3 style={{ color: '#b91c1c' }}>Errors</h3>
            {state.result.errors.length === 0
              ? <p className="note">No errors.</p>
              : <ul style={{ borderLeft: '4px solid #b91c1c', background: '#fef2f2', margin: 0, padding: '8px 8px 8px 24px' }}>
                {state.result.errors.map((message, index) => <li key={`e-${index}`}><span aria-hidden="true">✖ </span><span className="sr-only">Error: </span>{message}</li>)}
              </ul>}
          </section>
          <section aria-label="Validation warnings" style={{ margin: '8px 0' }}>
            <h3 style={{ color: '#b45309' }}>Warnings</h3>
            {state.result.warnings.length === 0
              ? <p className="note">No warnings.</p>
              : <ul style={{ borderLeft: '4px solid #d97706', background: '#fffbeb', margin: 0, padding: '8px 8px 8px 24px' }}>
                {state.result.warnings.map((message, index) => <li key={`w-${index}`}><span aria-hidden="true">⚠ </span><span className="sr-only">Warning: </span>{message}</li>)}
              </ul>}
          </section>
        </section>
      )}
    </div>
  );
}

// ---- Field validation rules (validation artifact) -------------------------------------------------------------
// Rows are derived from the schema fields; the server runs the rules. The client only edits configuration.
export const VALIDATION_TYPES = ['None', 'Regex', 'Number', 'Date', 'Length', 'List'] as const;
export type ValidationType = (typeof VALIDATION_TYPES)[number];
export const DATE_RULES = [['AnyDate', 'Any Date'], ['PastDate', 'Past Date'], ['FutureDate', 'Future Date']] as const;
export const DEFAULT_CONFIDENCE = 85;

/** `fieldName` is a schema path such as `LineItems.Amount` (FR-7D.6); `totalField` makes a table column total up to that field (ABBYY). */
export interface ValidationRule { fieldName: string; required: boolean; validationType: ValidationType; rule?: string; minimumConfidence?: number; totalField?: string }
export interface ValidationReviewSettings { requireManualReview: boolean; highlightFailedFields: boolean; blockExportOnValidationFailure: boolean }
export interface ValidationRuleSchemaField { name: string; displayName?: string; type?: string; required?: boolean; tableColumn?: boolean; repeating?: boolean }
export type ValidationContent = Record<string, unknown>;

const isType = (value: unknown): value is ValidationType => VALIDATION_TYPES.includes(value as ValidationType);

/** The artifact may be `{ rules, reviewSettings }`, wrapped as `{ validation: {...} }`, or a bare rules array. */
function root(content: unknown): Record<string, unknown> {
  if (Array.isArray(content)) return { rules: content };
  const c = (content ?? {}) as Record<string, unknown>;
  return c.validation && typeof c.validation === 'object' && !Array.isArray(c.validation) ? (c.validation as Record<string, unknown>) : c;
}

export function readReviewSettings(content: unknown): ValidationReviewSettings {
  const s = (root(content).reviewSettings ?? {}) as Partial<ValidationReviewSettings>;
  return {
    requireManualReview: typeof s.requireManualReview === 'boolean' ? s.requireManualReview : true,
    highlightFailedFields: typeof s.highlightFailedFields === 'boolean' ? s.highlightFailedFields : true,
    blockExportOnValidationFailure: typeof s.blockExportOnValidationFailure === 'boolean' ? s.blockExportOnValidationFailure : true,
  };
}

/** One rule per schema field; saved rules win. Unconfigured fields default to the schema's required flag, no validation. */
export function resolveValidationRules(content: unknown, schemaFields: ValidationRuleSchemaField[]): ValidationRule[] {
  const saved = root(content).rules;
  const byName = new Map<string, Partial<ValidationRule>>();
  if (Array.isArray(saved)) saved.forEach((item) => { if (item && typeof item.fieldName === 'string') byName.set(item.fieldName, item); });
  return schemaFields.map((field) => {
    const entry = byName.get(field.name);
    if (!entry) return { fieldName: field.name, required: field.required === true, validationType: 'None' as const, minimumConfidence: DEFAULT_CONFIDENCE };
    const rule: ValidationRule = {
      fieldName: field.name,
      required: typeof entry.required === 'boolean' ? entry.required : field.required === true,
      validationType: isType(entry.validationType) ? entry.validationType : 'None',
      minimumConfidence: typeof entry.minimumConfidence === 'number' ? entry.minimumConfidence : DEFAULT_CONFIDENCE,
    };
    if (rule.validationType !== 'None' && typeof entry.rule === 'string') rule.rule = entry.rule;
    if (field.tableColumn && typeof entry.totalField === 'string' && entry.totalField.trim()) rule.totalField = entry.totalField.trim();
    return rule;
  });
}

/** Payload written on save; keeps other root keys. */
export function withValidationDefaults(content: unknown, schemaFields: ValidationRuleSchemaField[]): ValidationContent {
  const base = Array.isArray(content) ? {} : { ...root(content) };
  return { ...base, rules: resolveValidationRules(content, schemaFields), reviewSettings: readReviewSettings(content) };
}

function parseLength(rule = ''): { min?: number; max?: number } {
  const [a, b] = rule.split('-');
  const num = (v?: string) => (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);
  return { min: num(a), max: num(b) };
}
function parseNumber(rule = ''): { min?: number; max?: number } {
  const [a, b] = rule.split(':');
  const num = (v?: string) => (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);
  return { min: num(a), max: num(b) };
}
const listValues = (rule = '') => rule.split(',').map((v) => v.trim()).filter(Boolean);

/** Messages for one rule, empty when valid. */
export function validateRule(rule: ValidationRule): string[] {
  const out: string[] = [];
  const confidence = rule.minimumConfidence;
  if (confidence !== undefined && !(confidence >= 0 && confidence <= 100)) out.push('Confidence Threshold must be between 0 and 100.');
  if (rule.validationType === 'Regex') {
    if (!rule.rule?.trim()) out.push('Regex pattern cannot be empty.');
    else { try { new RegExp(rule.rule); } catch { out.push('Regex pattern is not valid.'); } }
  }
  if (rule.validationType === 'List' && listValues(rule.rule).length === 0) out.push('At least one allowed value is required.');
  if (rule.validationType === 'Length') {
    const { min, max } = parseLength(rule.rule);
    if (min === undefined && max === undefined) out.push('Enter a minimum and/or maximum length.');
    else if (min !== undefined && max !== undefined && min > max) out.push('Minimum Length cannot exceed Maximum Length.');
  }
  if (rule.validationType === 'Number') {
    const { min, max } = parseNumber(rule.rule);
    if (min !== undefined && max !== undefined && min > max) out.push('Minimum value cannot exceed maximum value.');
  }
  if (rule.validationType === 'Date' && rule.rule && !DATE_RULES.some(([v]) => v === rule.rule)) out.push('Select a date rule.');
  return out;
}

export function validateValidationSettings(content: unknown, schemaFields: ValidationRuleSchemaField[]): { summary: string[] } {
  const rules = resolveValidationRules(content, schemaFields);
  const summary: string[] = [];
  if (!rules.some((r) => r.required || r.validationType !== 'None')) summary.push('At least one field must have a validation rule or be required.');
  rules.forEach((r) => validateRule(r).forEach((m) => summary.push(`${r.fieldName}: ${m}`)));
  const totals = new Set(totalCandidates(schemaFields).map((f) => f.name));
  rules.filter((r) => r.totalField && !totals.has(r.totalField)).forEach((r) => summary.push(`${r.fieldName}: the column total must be compared with a number or currency field outside tables.`));
  return { summary };
}

/** Single-value number or currency fields outside tables and repeating groups: what a column total can be compared with. */
export const totalCandidates = (fields: ValidationRuleSchemaField[]) =>
  fields.filter((f) => !f.tableColumn && !f.repeating && (f.type === 'number' || f.type === 'currency'));

const sectionStyle = { marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' } as const;
const cell = { padding: '4px 8px' } as const;

export function ValidationRulesPanel({ content, schemaFields, editable, onChange }: {
  content: ValidationContent; schemaFields: ValidationRuleSchemaField[]; editable: boolean; onChange: (next: ValidationContent) => void;
}) {
  const rules = resolveValidationRules(content, schemaFields);
  const review = readReviewSettings(content);
  const { summary } = validateValidationSettings(content, schemaFields);
  const typeCount = (t: ValidationType) => rules.filter((r) => r.validationType === t).length;
  const labelOf = (name: string) => schemaFields.find((f) => f.name === name)?.displayName || name;

  function update(nextRules: ValidationRule[], nextReview = review) { onChange(withValidationDefaults({ ...(Array.isArray(content) ? {} : root(content)), rules: nextRules, reviewSettings: nextReview }, schemaFields)); }
  function patch(name: string, p: Partial<ValidationRule>) {
    update(rules.map((r) => {
      if (r.fieldName !== name) return r;
      const next = { ...r, ...p };
      if (p.validationType && p.validationType !== r.validationType) next.rule = p.validationType === 'Date' ? 'AnyDate' : p.validationType === 'None' ? undefined : '';
      if (next.validationType === 'None') delete next.rule;
      if (!next.totalField) delete next.totalField;
      return next;
    }));
  }
  const patchReview = (p: Partial<ValidationReviewSettings>) => update(rules, { ...review, ...p });

  // ABBYY column total: offered on number and currency table columns, compared with a single-value field.
  function columnTotalEditor(r: ValidationRule, label: string) {
    const field = schemaFields.find((f) => f.name === r.fieldName);
    if (!field?.tableColumn || !(field.type === 'number' || field.type === 'currency')) return <span className="note">-</span>;
    return (
      <select className="e-input" aria-label={`Column total for ${label}`} disabled={!editable} value={r.totalField ?? ''}
        onChange={(e) => patch(r.fieldName, { totalField: e.target.value || undefined })}>
        <option value="">None</option>
        {totalCandidates(schemaFields).map((f) => <option key={f.name} value={f.name}>{`Equals ${f.displayName || f.name}`}</option>)}
      </select>
    );
  }

  function ruleEditor(r: ValidationRule, label: string) {
    const common = { className: 'e-input', disabled: !editable } as const;
    if (r.validationType === 'None') return <span className="note">-</span>;
    if (r.validationType === 'Date') {
      return (
        <select {...common} aria-label={`Date rule for ${label}`} value={r.rule || 'AnyDate'} onChange={(e) => patch(r.fieldName, { rule: e.target.value })}>
          {DATE_RULES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      );
    }
    if (r.validationType === 'Length' || r.validationType === 'Number') {
      const isLen = r.validationType === 'Length';
      const parsed = isLen ? parseLength(r.rule) : parseNumber(r.rule);
      const sep = isLen ? '-' : ':';
      const set = (min: string, max: string) => patch(r.fieldName, { rule: min === '' && max === '' ? '' : `${min}${sep}${max}` });
      const word = isLen ? 'Length' : 'Value';
      return (
        <span style={{ display: 'inline-flex', gap: 4 }}>
          <input {...common} type="number" style={{ width: 80 }} aria-label={`Min ${word} for ${label}`} placeholder="Min" value={parsed.min ?? ''} onChange={(e) => set(e.target.value, String(parsed.max ?? ''))} />
          <input {...common} type="number" style={{ width: 80 }} aria-label={`Max ${word} for ${label}`} placeholder="Max" value={parsed.max ?? ''} onChange={(e) => set(String(parsed.min ?? ''), e.target.value)} />
        </span>
      );
    }
    return (
      <input {...common} className="e-input mono" aria-label={`Rule for ${label}`} placeholder={r.validationType === 'Regex' ? '^[0-9]{8,18}$' : 'USD,EUR,GBP'}
        value={r.rule ?? ''} onChange={(e) => patch(r.fieldName, { rule: e.target.value })} />
    );
  }

  return (
    <div className="schema-editor__validation-rules">
      <p>The server checks these rules on every document. A rule on a table column is checked on each row, and a column total compares the column&apos;s sum with a field.</p>

      <section aria-label="Field Validation Rules" style={sectionStyle}>
        <h3>Field Validation Rules</h3>
        {rules.length === 0 ? (
          <p className="note">No schema fields are configured. Add fields on the Schema page first.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table aria-label="Field validation rules" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>{['Schema Field', 'Required', 'Validation Type', 'Rule', 'Column Total', 'Confidence Threshold'].map((h) => <th key={h} scope="col" style={{ ...cell, textAlign: 'left', borderBottom: '1px solid #e5e7eb' }}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {rules.map((r) => {
                  const label = labelOf(r.fieldName);
                  const errors = validateRule(r);
                  return (
                    <tr key={r.fieldName} style={{ borderBottom: '1px solid #e5e7eb', verticalAlign: 'top' }}>
                      <td className="e-rowcell" style={cell}>{label}</td>
                      <td className="e-rowcell" style={cell}>
                        <input type="checkbox" aria-label={`Required for ${label}`} checked={r.required} disabled={!editable} onChange={(e) => patch(r.fieldName, { required: e.target.checked })} />
                      </td>
                      <td className="e-rowcell" style={{ ...cell, width: 140 }}>
                        <select className="e-input" aria-label={`Validation type for ${label}`} value={r.validationType} disabled={!editable}
                          onChange={(e) => patch(r.fieldName, { validationType: e.target.value as ValidationType })}>
                          {VALIDATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </td>
                      <td className="e-rowcell" style={cell}>
                        {ruleEditor(r, label)}
                        {errors.map((m) => <div key={m} role="alert" className="note" style={{ color: '#b91c1c' }}>{m}</div>)}
                      </td>
                      <td className="e-rowcell" style={{ ...cell, width: 170 }}>
                        {columnTotalEditor(r, label)}
                      </td>
                      <td className="e-rowcell" style={{ ...cell, width: 120 }}>
                        <input className="e-input" type="number" min={0} max={100} aria-label={`Confidence threshold for ${label}`} disabled={!editable}
                          value={r.minimumConfidence ?? ''} onChange={(e) => patch(r.fieldName, { minimumConfidence: e.target.value === '' ? undefined : Number(e.target.value) })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {rules.length > 0 && !rules.some((r) => r.required || r.validationType !== 'None') && (
          <p role="alert" className="note" style={{ color: '#b91c1c' }}>At least one field must have a validation rule or be required.</p>
        )}
      </section>

      <section aria-label="Review Settings" style={sectionStyle}>
        <h3>Review Settings</h3>
        {([
          ['requireManualReview', 'Require Manual Review if validation fails'],
          ['highlightFailedFields', 'Highlight failed fields in Review screen'],
          ['blockExportOnValidationFailure', 'Block Export when validation fails'],
        ] as const).map(([key, text]) => (
          <div key={key}>
            <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" aria-label={text} checked={review[key]} disabled={!editable} onChange={(e) => patchReview({ [key]: e.target.checked })} />
              {text}
            </label>
          </div>
        ))}
      </section>

      <section aria-label="Validation Summary" style={sectionStyle}>
        <h3>Validation Summary</h3>
        <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '4px 16px', margin: 0 }}>
          <dt>Total Fields</dt><dd>{rules.length}</dd>
          <dt>Required Fields</dt><dd>{rules.filter((r) => r.required).length}</dd>
          <dt>Regex Rules</dt><dd>{typeCount('Regex')}</dd>
          <dt>Number Rules</dt><dd>{typeCount('Number')}</dd>
          <dt>Date Rules</dt><dd>{typeCount('Date')}</dd>
          <dt>Length Rules</dt><dd>{typeCount('Length')}</dd>
          <dt>List Rules</dt><dd>{typeCount('List')}</dd>
          <dt>Confidence Rules</dt><dd>{rules.filter((r) => r.minimumConfidence !== undefined).length}</dd>
          <dt>Manual Review Enabled</dt><dd>{review.requireManualReview ? 'Yes' : 'No'}</dd>
          <dt>Export Blocking Enabled</dt><dd>{review.blockExportOnValidationFailure ? 'Yes' : 'No'}</dd>
        </dl>
        {summary.length > 0 && <ul aria-label="Validation settings errors" className="note" style={{ color: '#b91c1c' }}>{summary.map((m) => <li key={m}>{m}</li>)}</ul>}
      </section>
    </div>
  );
}
