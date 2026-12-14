// Edits the classification configuration stored in classifier.json. Fields come from the schema; the server runs the
// classification itself, the client only edits configuration.
export type ClassifierContent = Record<string, unknown>;
export interface ClassificationField { fieldName: string; enabled: boolean }
export interface ClassifierSchemaField { name: string; displayName?: string; type?: string; required?: boolean }

export const DEFAULT_MIN_SCORE = 70;
const NO_FIELDS_MESSAGE = 'At least one field must be enabled for document classification.';

/** One entry per schema field. Saved settings win; unconfigured fields default to enabled when required, else disabled. */
export function resolveClassificationFields(content: unknown, schemaFields: ClassifierSchemaField[]): ClassificationField[] {
  const saved = (content as ClassifierContent | null)?.classificationFields;
  const byName = new Map<string, Partial<ClassificationField>>();
  if (Array.isArray(saved)) saved.forEach((item) => { if (item && typeof item.fieldName === 'string') byName.set(item.fieldName, item); });
  const configured = byName.size > 0;
  const resolved = schemaFields.map((field) => {
    const entry = byName.get(field.name);
    if (configured) return { fieldName: field.name, enabled: Boolean(entry?.enabled) };
    return { fieldName: field.name, enabled: field.required === true };
  });
  if (resolved.length > 0 && !resolved.some((f) => f.enabled)) {
    resolved[0] = { ...resolved[0], enabled: true };
  }
  return resolved;
}
export function readMinimumMatchScore(content: unknown): number {
  const value = (content as ClassifierContent | null)?.minimumMatchScore;
  return typeof value === 'number' ? value : DEFAULT_MIN_SCORE;
}

/** "Never send to AI": documents of this type are never sent to AI, for extraction or classification. Off unless saved as true. */
export function readNeverSendToAi(content: unknown): boolean {
  return (content as ClassifierContent | null)?.neverSendToAi === true;
}

export function readAutoAssign(content: unknown): boolean {
  const value = (content as ClassifierContent | null)?.autoAssignSchema;
  return typeof value === 'boolean' ? value : true;
}

/** Full classifier payload with defaults applied, used on save so derived defaults are persisted. */
export function withClassifierDefaults(content: unknown, schemaFields: ClassifierSchemaField[]): ClassifierContent {
  return {
    ...(content as ClassifierContent),
    minimumMatchScore: readMinimumMatchScore(content),
    autoAssignSchema: readAutoAssign(content),
    classificationFields: resolveClassificationFields(content, schemaFields),
  };
}

export function validateClassifier(content: unknown, schemaFields: ClassifierSchemaField[]): { summary: string[] } {
  const summary: string[] = [];
  const fields = resolveClassificationFields(content, schemaFields);
  const score = readMinimumMatchScore(content);
  if (!(score >= 50 && score <= 100)) summary.push('Minimum Match Score must be between 50% and 100%.');
  return { summary };
}

const sectionStyle = { marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' } as const;

export function ClassifierEditorPanel({ content, schemaFields, editable, onChange }: {
  content: ClassifierContent; schemaFields: ClassifierSchemaField[]; editable: boolean; onChange: (next: ClassifierContent) => void;
}) {
  const fields = resolveClassificationFields(content, schemaFields);
  const score = readMinimumMatchScore(content);
  const { summary } = validateClassifier(content, schemaFields);
  const enabled = fields.filter((field) => field.enabled);
  function update(patch: ClassifierContent) { onChange(withClassifierDefaults({ ...content, ...patch }, schemaFields)); }
  function patchField(name: string, patch: Partial<ClassificationField>) {
    update({ classificationFields: fields.map((field) => (field.fieldName === name ? { ...field, ...patch } : field)) });
  }

  return (
    <div className="schema-editor__classifier">
      <p>Select the schema fields used to identify documents of this type. Classification runs on the server.</p>

      <section aria-label="Classification Fields" style={sectionStyle}>
        <h3>Classification Fields</h3>
        {fields.length === 0 ? (
          <p className="note">No schema fields are configured. Add fields on the Schema page first.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table aria-label="Classification fields" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Field Name', 'Use For Classification'].map((header) => (
                    <th key={header} scope="col" style={{ textAlign: 'left', padding: '6px 16px', borderBottom: '1px solid #e5e7eb' }}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map((field) => {
                  const schemaField = schemaFields.find((item) => item.name === field.fieldName);
                  const label = schemaField?.displayName || field.fieldName;
                  return (
                    <tr key={field.fieldName} style={{ borderBottom: '1px solid #e5e7eb' }}>
                      <td className="e-rowcell">{label}</td>
                      <td className="e-rowcell">
                        <input type="checkbox" aria-label={`Use ${label} for classification`} checked={field.enabled} disabled={!editable}
                          onChange={(event) => patchField(field.fieldName, { enabled: event.target.checked })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {fields.length > 0 && enabled.length === 0 && <p role="alert" className="note" style={{ color: '#b91c1c' }}>{NO_FIELDS_MESSAGE}</p>}
      </section>

      <section aria-label="Minimum Match Score" style={sectionStyle}>
        <h3>Minimum Match Score</h3>

        <input type="range" min={50} max={100} step={1} aria-label="Minimum Match Score" value={score} disabled={!editable}
          onChange={(event) => update({ minimumMatchScore: Number(event.target.value) })} style={{ width: 320, maxWidth: '100%' }} />
        <strong style={{ marginLeft: 12 }}>{score}%</strong>
        <p className="note">A document must achieve at least this score before the schema can be automatically selected.</p>
      </section>

      <section aria-label="AI" style={sectionStyle}>
        <h3>AI</h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={readNeverSendToAi(content)} disabled={!editable}
            onChange={(event) => update({ neverSendToAi: event.target.checked })} />
          <span>Never send documents of this type to AI</span>
        </label>
        <p className="note">When AI is on, it is not used to extract fields of this type, and this type is left out of AI classification.</p>
      </section>
      {summary.length > 0 && <ul aria-label="Classifier validation summary" className="note" style={{ color: '#b91c1c' }}>{summary.map((m) => <li key={m}>{m}</li>)}</ul>}
    </div>
  );
}
