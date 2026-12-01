// Read-only view of the rules a package supplies in its schema payload (`rules`). The client never evaluates them:
// execution and persistence of rule edits belong to the server validation framework (WP-S005R-10).
type RuleRow = { key: string; name: string; type: string; severity: 'Error' | 'Warning' | ''; expression: string; message: string };

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function readSchemaRules(content: unknown): RuleRow[] {
  const raw = (content as { rules?: unknown } | null)?.rules;
  if (!Array.isArray(raw)) return [];
  return raw.map((entry, index) => {
    const rule = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const severity = text(rule.severity).toLowerCase();
    return {
      key: `rule-${index}`,
      name: text(rule.name) || text(rule.ruleName) || text(rule.id) || `Rule ${index + 1}`,
      type: text(rule.type) || text(rule.ruleType),
      severity: severity === 'error' ? 'Error' : severity === 'warning' ? 'Warning' : '',
      expression: text(rule.expression),
      message: text(rule.reviewerMessage) || text(rule.message),
    };
  });
}

const TYPE_LABELS: Record<string, string> = {
  RequiredField: 'Required Field', DateValidation: 'Date Validation', NumericValidation: 'Numeric Validation',
  PatternValidation: 'Pattern Validation', CrossFieldValidation: 'Cross Field', CustomExpression: 'Custom Expression',
};

const cell = { padding: '8px 16px', borderBottom: '1px solid #e5e7eb', textAlign: 'left' as const, verticalAlign: 'middle' as const };

export function SchemaRulesSection({ content, system }: { content: unknown; system: boolean }) {
  const rules = readSchemaRules(content);
  return (
    <section aria-label="Rules" className="schema-editor__rules" style={{ marginTop: 32, paddingTop: 24, borderTop: '2px solid #e5e7eb' }}>
      <h3 style={{ margin: 0 }}>{rules.length > 0 ? `Rules (${rules.length})` : 'Rules'}</h3>
      <p className="note">Rules are saved with the package; server-side execution is not yet active.</p>
      {rules.length === 0 ? (
        <div>
          <p><b>No Rules Defined</b></p>
          <p className="note">{system ? 'Rules are supplied by the package definition.' : 'Rules help validate extracted data before approval. Rule editing becomes available when the server validation contract is released.'}</p>
        </div>
      ) : (
        <table role="grid" aria-label="Rules grid" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>{['Rule Name', 'Rule Type', 'Severity', 'Expression', 'Reviewer Message'].map((header) => <th key={header} scope="col" style={cell}>{header}</th>)}</tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.key}>
                <td style={cell}><b>{rule.name}</b></td>
                <td style={cell}>{TYPE_LABELS[rule.type] ?? rule.type}</td>
                <td style={cell}>{rule.severity ? <span>{rule.severity === 'Error' ? '🔴' : '🟡'} {rule.severity}</span> : ''}</td>
                <td style={cell}><code className="mono">{rule.expression}</code></td>
                <td style={cell}>{rule.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
