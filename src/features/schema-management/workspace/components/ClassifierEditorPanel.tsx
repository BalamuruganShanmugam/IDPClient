// Edits the classification configuration stored in classifier.json. Fields come from the schema; the server runs the
// classification itself, the client only edits configuration.
export type ClassifierContent = Record<string, unknown>;
export type ClassificationWeight = 'High' | 'Medium' | 'Low';
export interface ClassificationField { fieldName: string; enabled: boolean; weight: ClassificationWeight }
export interface ClassifierSchemaField { name: string; displayName?: string; type?: string; required?: boolean }

export const WEIGHTS: ClassificationWeight[] = ['High', 'Medium', 'Low'];
export const DEFAULT_MIN_SCORE = 70;
const NO_FIELDS_MESSAGE = 'At least one field must be enabled for document classification.';

const isWeight = (value: unknown): value is ClassificationWeight => WEIGHTS.includes(value as ClassificationWeight);

/** One entry per schema field. Saved settings win; unconfigured fields default to required => enabled/High, else disabled/Medium. */
export function resolveClassificationFields(content: unknown, schemaFields: ClassifierSchemaField[]): ClassificationField[] {
  const saved = (content as ClassifierContent | null)?.classificationFields;
  const byName = new Map<string, Partial<ClassificationField>>();
  if (Array.isArray(saved)) saved.forEach((item) => { if (item && typeof item.fieldName === 'string') byName.set(item.fieldName, item); });
  const configured = byName.size > 0;
  return schemaFields.map((field) => {
    const entry = byName.get(field.name);
    if (configured) return { fieldName: field.name, enabled: Boolean(entry?.enabled), weight: isWeight(entry?.weight) ? entry.weight : 'Medium' };
    return { fieldName: field.name, enabled: field.required === true, weight: field.required === true ? 'High' : 'Medium' };
  });
}
export function readMinimumMatchScore(content: unknown): number {
  const value = (content as ClassifierContent | null)?.minimumMatchScore;
  return typeof value === 'number' ? value : DEFAULT_MIN_SCORE;
}
export function readAutoAssign(content: unknown): boolean {
  const value = (content as ClassifierContent | null)?.autoAssignSchema;
  return typeof value === 'boolean' ? value : true;
}

/** Full classifier payload with defaults applied, used on save so derived defaults are persisted. */
export function withClassifierDefaults(content: unknown, schemaFields: ClassifierSchemaField[]): ClassifierContent {
  return {
    ...(content as ClassifierContent),
    classificationFields: resolveClassificationFields(content, schemaFields),
    minimumMatchScore: readMinimumMatchScore(content),
  };
}

export function validateClassifier(content: unknown, schemaFields: ClassifierSchemaField[]): { summary: string[] } {
  const summary: string[] = [];
  const fields = resolveClassificationFields(content, schemaFields);
  const score = readMinimumMatchScore(content);
  if (!fields.some((field) => field.enabled)) summary.push(NO_FIELDS_MESSAGE);
  if (fields.some((field) => field.enabled && !isWeight(field.weight))) summary.push('Weight is required for every enabled field.');
  if (score < 50 || score > 100) summary.push('Minimum Match Score must be between 50 and 100.');
  return { summary };
}

const sectionStyle = { marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' } as const;

export function ClassifierEditorPanel({ content, schemaFields, editable, onChange }: {
  content: ClassifierContent; schemaFields: ClassifierSchemaField[]; editable: boolean; onChange: (next: ClassifierContent) => void;
}) {
  const fields = resolveClassificationFields(content, schemaFields);
  const enabled = fields.filter((field) => field.enabled);
  const minimumMatchScore = readMinimumMatchScore(content);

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
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
          <input
            type="range"
            min={50}
            max={100}
            aria-label="Minimum Match Score"
            value={minimumMatchScore}
            disabled={!editable}
            onChange={(event) => update({ minimumMatchScore: Number(event.target.value) })}
          />
          <span>{minimumMatchScore}%</span>
        </div>
        <p className="note" style={{ marginTop: 4 }}>At least this share of the checked fields and keywords must be found.</p>
      </section>
    </div>
  );
}
