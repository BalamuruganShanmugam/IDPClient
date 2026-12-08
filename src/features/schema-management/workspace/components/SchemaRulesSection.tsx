import { useRef } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';

// Rules of a schema (`rules` in schema.json). Each rule has an ID, an expression, a reviewer-facing message and a severity.
// Saved in the server's shape: { id, type, severity: 'Error' | 'Warning', expression, message }. Older rules that used
// `reviewerMessage` are read and converted on save. Other properties are kept as they are when a rule is edited.
// The client only stores rules; the server validation framework runs them.
type Rule = Record<string, unknown>;
export type RuleRow = { id: string; expression: string; message: string; severity: 'error' | 'warning' };

const text = (value: unknown) => (typeof value === 'string' ? value : '');

function rawRules(content: unknown): Rule[] {
  const raw = (content as { rules?: unknown } | null)?.rules;
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => (entry && typeof entry === 'object' ? (entry as Rule) : {}));
}

export function readRuleRows(content: unknown): RuleRow[] {
  return rawRules(content).map((rule) => ({
    id: text(rule.id) || text(rule.name) || text(rule.ruleName),
    expression: text(rule.expression),
    message: text(rule.reviewerMessage) || text(rule.message),
    severity: text(rule.severity).toLowerCase() === 'warning' ? 'warning' : 'error',
  }));
}

// The server's rule id format (SchemaRuleChecks): starts with a letter; letters, numbers, "-" and "_"; at most 100 characters.
const RULE_ID = /^[A-Za-z][A-Za-z0-9_-]{0,99}$/;
export const RULE_ID_HINT = 'Start with a letter and use only letters, numbers, - and _ (for example total-amount-check).';
const DEFAULT_TYPE = 'CrossFieldValidation';

function toServerRule(rule: Rule, row: RuleRow): Rule {
  const { reviewerMessage: _legacy, ...rest } = rule;
  return {
    ...rest,
    id: row.id.trim(),
    type: text(rule.type) || DEFAULT_TYPE,
    severity: row.severity === 'warning' ? 'Warning' : 'Error',
    expression: row.expression.trim(),
    message: row.message.trim(),
  };
}

/** Rules in the shape the server reads; run on save so rules made by older versions save too. */
export function withServerRules<T>(content: T): T {
  const rules = rawRules(content);
  if (rules.length === 0) return content;
  const rows = readRuleRows(content);
  return { ...(content as Record<string, unknown>), rules: rules.map((rule, i) => toServerRule(rule, rows[i])) } as T;
}

/** Problems with one rule, shown next to it. */
export function ruleRowProblems(row: RuleRow): { id?: string; expression?: string; message?: string } {
  const out: { id?: string; expression?: string; message?: string } = {};
  if (!row.id.trim()) out.id = 'Rule ID is required.';
  else if (!RULE_ID.test(row.id.trim())) out.id = RULE_ID_HINT;
  if (!row.expression.trim()) out.expression = 'Expression is required.';
  if (!row.message.trim()) out.message = 'Reviewer message is required.';
  return out;
}

/** Problems that block saving the schema. An empty list means the rules can be saved. */
export function validateSchemaRules(content: unknown): string[] {
  const rows = readRuleRows(content);
  const problems: string[] = [];
  if (rows.some((row) => !row.id.trim() || !row.expression.trim())) problems.push('Every rule needs an ID and an expression.');
  rows.filter((row) => row.id.trim() && !RULE_ID.test(row.id.trim())).forEach((row) => problems.push(`Rule ID '${row.id.trim()}' is not valid. ${RULE_ID_HINT}`));
  if (rows.some((row) => !row.message.trim())) problems.push('Every rule needs a reviewer message.');
  const ids = rows.map((row) => row.id.trim()).filter(Boolean);
  if (new Set(ids).size !== ids.length) problems.push('Rule IDs must be unique.');
  return problems;
}

// Same header and row look as the schema fields table above it.
const headerCell = { textAlign: 'left' as const, padding: '8px 16px', borderBottom: '1px solid #e5e7eb' };

export function SchemaRulesSection({ content, onChange }: { content: unknown; onChange: (next: Record<string, unknown>) => void }) {
  const rules = rawRules(content);
  const rows = readRuleRows(content);
  // Stable row keys so the text boxes keep the right value after a rule above them is deleted.
  const rowIds = useRef<string[]>([]);
  const seed = useRef(0);
  while (rowIds.current.length < rows.length) { seed.current += 1; rowIds.current.push(`rule-${seed.current}`); }
  if (rowIds.current.length > rows.length) rowIds.current = rowIds.current.slice(0, rows.length);

  function withRules(nextRules: Rule[]) {
    onChange({ ...(content as Record<string, unknown>), rules: nextRules });
  }

  function updateRule(index: number, patch: Partial<RuleRow>) {
    const updated = { ...rows[index], ...patch };
    withRules(rules.map((rule, position) => (position === index ? toServerRule(rule, updated) : rule)));
  }

  function addRule() {
    withRules([...rules, { id: '', type: DEFAULT_TYPE, severity: 'Error', expression: '', message: '' }]);
  }

  function removeRule(index: number) {
    rowIds.current = rowIds.current.filter((_, position) => position !== index);
    withRules(rules.filter((_, position) => position !== index));
  }

  return (
    <section aria-label="Rules" className="schema-editor__rules" style={{ marginTop: 32, paddingTop: 24, borderTop: '2px solid #e5e7eb' }}>
      <h3 style={{ margin: 0 }}>{rows.length > 0 ? `Rules (${rows.length})` : 'Rules'}</h3>
      <p className="note">Write each expression as the condition that must be true, for example <code>invoiceDate &lt; dueDate</code>; the rule fails when it is false. A rule runs after extraction and again in review. A failed Error rule stops approval unless a reviewer with permission overrides it; a Warning is shown but never blocks.</p>
      {rows.length === 0 ? (
        <section className="schema-editor__empty" aria-label="Rules empty state">
          <p>No Rules Defined</p>
          <p className="note">Add a rule to check extracted values, for example Net + Tax must equal Total.</p>
          <ButtonComponent type="button" cssClass="e-primary" onClick={addRule}>Add rule</ButtonComponent>
        </section>
      ) : (
        <>
          <table role="grid" aria-label="Rules grid" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>{['Rule ID', 'Expression', 'Reviewer Message', 'Severity', 'Actions'].map((header) => <th key={header} scope="col" style={headerCell}>{header}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                // Format problems show while typing; a missing value is reported when saving.
                const idError = row.id.trim() ? ruleRowProblems(row).id : undefined;
                return (
                <tr key={rowIds.current[index]} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td className="e-rowcell">
                    <TextBoxComponent value={row.id} placeholder="rule-id" cssClass="mono w-full font-medium"
                      htmlAttributes={{ 'aria-label': `Rule ID ${index + 1}`, 'aria-invalid': idError ? 'true' : 'false', ...(idError ? { 'aria-describedby': `rule-id-error-${index}` } : {}) }}
                      change={(args: { value?: string }) => updateRule(index, { id: args.value ?? '' })} />
                    {idError && <p id={`rule-id-error-${index}`} className="schema-editor__field-error" style={{ color: '#b91c1c', fontSize: 12, margin: '4px 0 0' }}>{idError}</p>}
                  </td>
                  <td className="e-rowcell">
                    <TextBoxComponent value={row.expression} placeholder="netAmount + taxAmount == totalAmount" cssClass="mono w-full"
                      htmlAttributes={{ 'aria-label': `Expression ${index + 1}` }} change={(args: { value?: string }) => updateRule(index, { expression: args.value ?? '' })} />
                  </td>
                  <td className="e-rowcell">
                    <TextBoxComponent value={row.message} placeholder="Message shown to the reviewer" cssClass="w-full"
                      htmlAttributes={{ 'aria-label': `Reviewer message ${index + 1}` }} change={(args: { value?: string }) => updateRule(index, { message: args.value ?? '' })} />
                  </td>
                  <td className="e-rowcell">
                    <select className="e-input" aria-label={`Severity ${index + 1}`} value={row.severity}
                      onChange={(e) => updateRule(index, { severity: e.target.value === 'warning' ? 'warning' : 'error' })}>
                      <option value="error">Error</option>
                      <option value="warning">Warning</option>
                    </select>
                  </td>
                  <td className="e-rowcell" style={{ textAlign: 'center' }}>
                    <ButtonComponent type="button" cssClass="e-outline" onClick={() => removeRule(index)} aria-label={`Delete rule ${row.id || index + 1}`}>Delete</ButtonComponent>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          <div className="schema-editor__panel-actions" style={{ marginTop: 12 }}>
            <ButtonComponent type="button" cssClass="e-primary" onClick={addRule}>Add rule</ButtonComponent>
          </div>
        </>
      )}
    </section>
  );
}
