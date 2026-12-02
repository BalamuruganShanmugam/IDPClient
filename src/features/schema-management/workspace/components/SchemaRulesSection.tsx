import { useRef } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';

// Rules of a schema (`rules` in schema.json). Each rule has an ID, an expression and a reviewer-facing message.
// Properties the editor does not show (for example type or severity) are kept as they are when a rule is edited.
// The client only stores rules; the server validation framework runs them.
type Rule = Record<string, unknown>;
export type RuleRow = { id: string; expression: string; message: string };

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
  }));
}

/** Problems that block saving the schema. An empty list means the rules can be saved. */
export function validateSchemaRules(content: unknown): string[] {
  const rows = readRuleRows(content);
  const problems: string[] = [];
  if (rows.some((row) => !row.id.trim() || !row.expression.trim())) problems.push('Every rule needs an ID and an expression.');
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
    withRules(rules.map((rule, position) => (position === index
      ? { ...rule, id: updated.id, expression: updated.expression, reviewerMessage: updated.message }
      : rule)));
  }

  function addRule() {
    withRules([...rules, { id: '', expression: '', reviewerMessage: '' }]);
  }

  function removeRule(index: number) {
    rowIds.current = rowIds.current.filter((_, position) => position !== index);
    withRules(rules.filter((_, position) => position !== index));
  }

  return (
    <section aria-label="Rules" className="schema-editor__rules" style={{ marginTop: 32, paddingTop: 24, borderTop: '2px solid #e5e7eb' }}>
      <h3 style={{ margin: 0 }}>{rows.length > 0 ? `Rules (${rows.length})` : 'Rules'}</h3>
      <p className="note">A rule runs after extraction. If it fails, the document goes to review.</p>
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
              <tr>{['Rule ID', 'Expression', 'Reviewer Message', 'Actions'].map((header) => <th key={header} scope="col" style={headerCell}>{header}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={rowIds.current[index]} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td className="e-rowcell">
                    <TextBoxComponent value={row.id} placeholder="rule-id" cssClass="mono w-full font-medium"
                      htmlAttributes={{ 'aria-label': `Rule ID ${index + 1}` }} change={(args: { value?: string }) => updateRule(index, { id: args.value ?? '' })} />
                  </td>
                  <td className="e-rowcell">
                    <TextBoxComponent value={row.expression} placeholder="netAmount + taxAmount == totalAmount" cssClass="mono w-full"
                      htmlAttributes={{ 'aria-label': `Expression ${index + 1}` }} change={(args: { value?: string }) => updateRule(index, { expression: args.value ?? '' })} />
                  </td>
                  <td className="e-rowcell">
                    <TextBoxComponent value={row.message} placeholder="Message shown to the reviewer" cssClass="w-full"
                      htmlAttributes={{ 'aria-label': `Reviewer message ${index + 1}` }} change={(args: { value?: string }) => updateRule(index, { message: args.value ?? '' })} />
                  </td>
                  <td className="e-rowcell" style={{ textAlign: 'center' }}>
                    <ButtonComponent type="button" cssClass="e-outline" onClick={() => removeRule(index)} aria-label={`Delete rule ${row.id || index + 1}`}>Delete</ButtonComponent>
                  </td>
                </tr>
              ))}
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
