// Export mapping: how approved schema fields are mapped into the outgoing Custom API payload. Rows are always derived from
// the schema fields; the client only edits configuration, the server applies it at export time.
export const EXPORT_TRANSFORMS = ['None', 'DateISO', 'Number', 'Currency', 'Uppercase', 'Lowercase', 'Trim'] as const;
export type ExportTransform = (typeof EXPORT_TRANSFORMS)[number];
const TRANSFORM_LABELS: Record<ExportTransform, string> = { None: 'None', DateISO: 'Date ISO', Number: 'Number', Currency: 'Currency', Uppercase: 'Uppercase', Lowercase: 'Lowercase', Trim: 'Trim' };

export interface ExportMapping { schemaFieldName: string; apiFieldName: string; transform: ExportTransform; required: boolean; defaultValue?: string }
export interface ExportConfiguration {
  destinationType: 'CustomApi';
  apiConfiguration: { endpointUrl: string; httpMethod: 'POST' };
  mappings: ExportMapping[];
}
export interface ExportSchemaField { name: string; displayName?: string; required?: boolean }

const ENDPOINT_REQUIRED = 'API Endpoint URL is required.';
const errorColor = '#b91c1c';
const isTransform = (value: unknown): value is ExportTransform => EXPORT_TRANSFORMS.includes(value as ExportTransform);

function readSaved(content: unknown): Partial<ExportMapping>[] {
  const list = (content as { mappings?: unknown } | null)?.mappings;
  return Array.isArray(list) ? list.filter((item) => item && typeof item.schemaFieldName === 'string') : [];
}
export function readEndpointUrl(content: unknown): string {
  const url = (content as { apiConfiguration?: { endpointUrl?: unknown } } | null)?.apiConfiguration?.endpointUrl;
  return typeof url === 'string' ? url : '';
}

/** One mapping per schema field. Saved values win; new fields default to name / None / schema required. */
export function resolveExportMappings(content: unknown, schemaFields: ExportSchemaField[]): ExportMapping[] {
  const byName = new Map(readSaved(content).map((item) => [item.schemaFieldName as string, item]));
  return schemaFields.map((field) => {
    const saved = byName.get(field.name);
    const mapping: ExportMapping = {
      schemaFieldName: field.name,
      apiFieldName: typeof saved?.apiFieldName === 'string' && saved.apiFieldName.trim() ? saved.apiFieldName : field.name,
      transform: isTransform(saved?.transform) ? saved.transform : 'None',
      required: typeof saved?.required === 'boolean' ? saved.required : field.required === true,
    };
    if (typeof saved?.defaultValue === 'string' && saved.defaultValue !== '') mapping.defaultValue = saved.defaultValue;
    return mapping;
  });
}

/** Full configuration with defaults filled in, preserving unknown keys. */
export function withExportDefaults(content: unknown, schemaFields: ExportSchemaField[]): ExportConfiguration {
  const base = (content && typeof content === 'object' && !Array.isArray(content) ? content : {}) as Record<string, unknown>;
  return {
    ...base,
    destinationType: 'CustomApi',
    apiConfiguration: { ...((base.apiConfiguration as object) ?? {}), endpointUrl: readEndpointUrl(content).trim(), httpMethod: 'POST' },
    mappings: resolveExportMappings(content, schemaFields),
  };
}

/**
 * Blocking problems go to `summary` (save is refused) and `names`/`endpoint` (shown beside the field). Advisory notes go
 * to `warnings` and never block. Rows are derived from the schema, so most checks read the raw saved entries.
 * The destination is a Custom API with no field catalogue, so "unused destination fields" cannot be known.
 */
export function validateExportMapping(content: unknown, schemaFields: ExportSchemaField[]): { endpoint?: string; names: Record<string, string>; summary: string[]; warnings: string[] } {
  const summary: string[] = [];
  const warnings: string[] = [];
  const url = readEndpointUrl(content).trim();
  let endpoint: string | undefined;
  if (!url) endpoint = ENDPOINT_REQUIRED;
  else {
    try { if (!/^https?:$/.test(new URL(url).protocol)) throw new Error(); } catch { endpoint = 'API Endpoint URL must be a valid http(s) URL.'; }
  }
  if (endpoint) summary.push(endpoint);

  const names: Record<string, string> = {};
  const fieldByName = new Map(schemaFields.map((field) => [field.name, field]));
  const saved = readSaved(content);

  // Block: a saved mapping for a schema field that no longer exists.
  saved.filter((entry) => !fieldByName.has(entry.schemaFieldName as string)).forEach((entry) => {
    summary.push(`The mapping for "${entry.schemaFieldName}" refers to a schema field that does not exist. Remove it in the JSON view.`);
  });

  // Block a required field left without an API property name; warn for an optional one.
  saved.forEach((entry) => {
    const field = fieldByName.get(entry.schemaFieldName as string);
    if (!field) return;
    const blank = typeof entry.apiFieldName === 'string' && entry.apiFieldName.trim() === '';
    if (!blank) return;
    if (field.required === true || entry.required === true) {
      names[field.name] = 'API Property Name is required.';
      summary.push(`${field.name}: A required field must be mapped to an API property.`);
    } else {
      warnings.push(`${field.name}: optional field has no API property name, so its schema name is used.`);
    }
  });

  // Warn about schema fields missing from an existing mapping.
  if (saved.length > 0) {
    const savedNames = new Set(saved.map((entry) => entry.schemaFieldName));
    schemaFields.filter((field) => !savedNames.has(field.name)).forEach((field) => {
      warnings.push(`${field.name}: schema field is not in the saved mapping yet, so its schema name is used.`);
    });
  }

  // Block: two schema fields sent to the same API property.
  const seen = new Set<string>();
  resolveExportMappings(content, schemaFields).forEach((mapping) => {
    const name = mapping.apiFieldName.trim();
    if (!name) names[mapping.schemaFieldName] = 'API Property Name is required.';
    else if (seen.has(name)) names[mapping.schemaFieldName] = 'API Property Name must be unique.';
    seen.add(name);
    if (names[mapping.schemaFieldName] && !summary.some((line) => line.startsWith(`${mapping.schemaFieldName}:`))) summary.push(`${mapping.schemaFieldName}: ${names[mapping.schemaFieldName]}`);
  });
  return { endpoint, names, summary, warnings };
}

export function buildSamplePayload(mappings: ExportMapping[]): Record<string, string> {
  return Object.fromEntries(mappings.map((m) => [m.apiFieldName, `{{${m.schemaFieldName}}}`]));
}

export function ExportMappingPanel({ content, schemaFields, editable, onChange }: {
  content: unknown; schemaFields: ExportSchemaField[]; editable: boolean; onChange: (next: Record<string, unknown>) => void;
}) {
  const config = withExportDefaults(content, schemaFields);
  const { endpoint, names, warnings } = validateExportMapping(content, schemaFields);
  const labels = new Map(schemaFields.map((f) => [f.name, f.displayName || f.name]));
  // Keep the raw (untrimmed) endpoint while typing.
  const emit = (patch: { endpointUrl?: string; mappings?: ExportMapping[] }) => onChange({
    ...config,
    apiConfiguration: { ...config.apiConfiguration, endpointUrl: patch.endpointUrl ?? readEndpointUrl(content) },
    mappings: patch.mappings ?? config.mappings,
  });
  const patchRow = (name: string, patch: Partial<ExportMapping>) => {
    const mappings = config.mappings.map((m) => {
      if (m.schemaFieldName !== name) return m;
      const next = { ...m, ...patch };
      if (!next.defaultValue) delete next.defaultValue;
      return next;
    });
    emit({ mappings });
  };
  const cell = { padding: '6px 12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left' as const };
  const section = { marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' };

  return (
    <div className="schema-editor__mapping">
      <p>Export mapping defines how approved document data is sent to the external destination.</p>

      <section aria-label="Destination Type">
        <h3>Destination Type</h3>
        <select className="e-input" aria-label="Destination Type" value="CustomApi" disabled onChange={() => undefined}>
          <option value="CustomApi">Custom API</option>
        </select>
      </section>

      <section aria-label="API Configuration" style={section}>
        <h3>API Configuration</h3>
        <div style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Endpoint URL *</span>
            <input className="e-input" aria-label="Endpoint URL" aria-invalid={Boolean(endpoint)} placeholder="https://api.company.com/documents"
              value={readEndpointUrl(content)} readOnly={!editable} onChange={(e) => emit({ endpointUrl: e.target.value })} />
            {endpoint && <span role="alert" className="note" style={{ color: errorColor }}>{endpoint}</span>}
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>HTTP Method</span>
            <select className="e-input" aria-label="HTTP Method" value="POST" disabled onChange={() => undefined}><option value="POST">POST</option></select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Authentication</span>
            <select className="e-input" aria-label="Authentication" value="None" disabled onChange={() => undefined}><option value="None">None</option></select>
          </label>
        </div>
      </section>

      <section aria-label="Field Mapping" style={section}>
        <h3>Field Mapping</h3>
        {config.mappings.length === 0 ? (
          <p className="note">The schema has no fields yet. Add fields on the Fields tab to create export mappings.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table role="grid" aria-label="Export field mapping" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>{['Schema Field', 'API Property Name', 'Transform', 'Required', 'Default Value'].map((h) => <th key={h} scope="col" style={cell}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {config.mappings.map((m) => (
                  <tr key={m.schemaFieldName}>
                    <td className="e-rowcell" style={cell}>{labels.get(m.schemaFieldName)}</td>
                    <td className="e-rowcell" style={cell}>
                      <input className="e-input mono" aria-label={`API Property Name for ${m.schemaFieldName}`} aria-invalid={Boolean(names[m.schemaFieldName])}
                        value={m.apiFieldName} readOnly={!editable} onChange={(e) => patchRow(m.schemaFieldName, { apiFieldName: e.target.value })} />
                      {names[m.schemaFieldName] && <div role="alert" className="note" style={{ color: errorColor }}>{names[m.schemaFieldName]}</div>}
                    </td>
                    <td className="e-rowcell" style={cell}>
                      <select className="e-input" aria-label={`Transform for ${m.schemaFieldName}`} value={m.transform} disabled={!editable}
                        onChange={(e) => patchRow(m.schemaFieldName, { transform: e.target.value as ExportTransform })}>
                        {EXPORT_TRANSFORMS.map((t) => <option key={t} value={t}>{TRANSFORM_LABELS[t]}</option>)}
                      </select>
                    </td>
                    <td className="e-rowcell" style={cell}>
                      <input type="checkbox" aria-label={`Required for ${m.schemaFieldName}`} checked={m.required} disabled={!editable}
                        onChange={(e) => patchRow(m.schemaFieldName, { required: e.target.checked })} />
                    </td>
                    <td className="e-rowcell" style={cell}>
                      <input className="e-input" aria-label={`Default Value for ${m.schemaFieldName}`} value={m.defaultValue ?? ''} readOnly={!editable}
                        onChange={(e) => patchRow(m.schemaFieldName, { defaultValue: e.target.value })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {warnings.length > 0 && (
        <section aria-label="Mapping Warnings" style={section}>
          <h3>Warnings</h3>
          <p className="note">These do not block saving.</p>
          <ul role="status">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </section>
      )}

      <section aria-label="Sample Payload Preview" style={section}>
        <h3>Sample Payload Preview</h3>
        <pre className="mono" aria-label="Sample payload">{JSON.stringify(buildSamplePayload(config.mappings), null, 2)}</pre>
      </section>

      <section aria-label="Export Summary" style={section}>
        <h3>Export Summary</h3>
        <p style={{ margin: 0 }}>Total Schema Fields : {schemaFields.length}</p>
        <p style={{ margin: 0 }}>Mapped Fields : {config.mappings.length}</p>
        <p style={{ margin: 0 }}>Required Fields : {config.mappings.filter((m) => m.required).length}</p>
        <p style={{ margin: 0 }}>Configured Endpoint : {readEndpointUrl(content).trim() ? 'Yes' : 'No'}</p>
        <p style={{ margin: 0 }}>Destination : Custom API</p>
      </section>
    </div>
  );
}
