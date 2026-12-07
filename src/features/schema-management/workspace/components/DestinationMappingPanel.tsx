
// mappings/destination.json: which schema field goes to which field in the target system.
// Stored in the server MappingDefinition shape ({ destination, entries: [{ schemaField, targetField, transform }] }).
// Keys the editor does not show are kept as they are.
type Rec = Record<string, unknown>;
export type DestinationEntry = { schemaField: string; targetField: string; transform: string };
export interface DestinationSchemaField { name: string; required?: boolean }

export const DESTINATIONS: ReadonlyArray<[value: string, label: string]> = [
  ['SAP', 'SAP'], ['Dynamics365', 'Microsoft Dynamics 365'], ['Salesforce', 'Salesforce'], ['CustomApi', 'Custom REST'],
];
export const DESTINATION_TRANSFORMS: ReadonlyArray<[value: string, label: string]> = [
  ['none', 'none'], ['dateISO', 'date ISO'], ['number', 'number'], ['uppercase', 'uppercase'], ['lookup', 'lookup'],
];
const DEFAULT_DESTINATION = 'CustomApi';

/** Example mappings per document type, from the Bold IDP prebuilt packs. Target names are examples only. */
const EXAMPLES: ReadonlyArray<{ match: RegExp; destination: string; entries: DestinationEntry[] }> = [
  { match: /invoice/i, destination: 'SAP', entries: [
    { schemaField: 'invoiceNumber', targetField: 'REF_DOC_NO', transform: 'none' }, { schemaField: 'invoiceDate', targetField: 'DOC_DATE', transform: 'dateISO' },
    { schemaField: 'totalAmount', targetField: 'GROSS_AMOUNT', transform: 'number' }, { schemaField: 'currency', targetField: 'CURRENCY', transform: 'none' },
    { schemaField: 'vendorName', targetField: 'VENDOR', transform: 'lookup' }, { schemaField: 'poNumber', targetField: 'PO_NUMBER', transform: 'none' }] },
  { match: /receipt/i, destination: 'Dynamics365', entries: [
    { schemaField: 'merchantName', targetField: 'merchant', transform: 'none' }, { schemaField: 'receiptDate', targetField: 'date', transform: 'dateISO' },
    { schemaField: 'total', targetField: 'amount', transform: 'number' }] },
  { match: /lease/i, destination: 'CustomApi', entries: [
    { schemaField: 'landlord', targetField: 'landlord', transform: 'none' }, { schemaField: 'tenant', targetField: 'tenant', transform: 'none' },
    { schemaField: 'monthlyRent', targetField: 'rent', transform: 'number' }, { schemaField: 'startDate', targetField: 'start', transform: 'dateISO' }] },
  { match: /contract|agreement/i, destination: 'CustomApi', entries: [
    { schemaField: 'partyA', targetField: 'party_a', transform: 'none' }, { schemaField: 'partyB', targetField: 'party_b', transform: 'none' },
    { schemaField: 'effectiveDate', targetField: 'effective_date', transform: 'dateISO' }, { schemaField: 'contractValue', targetField: 'value', transform: 'number' }] },
  { match: /claim|insurance/i, destination: 'CustomApi', entries: [
    { schemaField: 'policyNumber', targetField: 'policy_id', transform: 'none' }, { schemaField: 'dateOfLoss', targetField: 'loss_date', transform: 'dateISO' },
    { schemaField: 'claimedAmount', targetField: 'amount', transform: 'number' }] },
  { match: /passport|identity|\bid\b/i, destination: 'CustomApi', entries: [
    { schemaField: 'fullName', targetField: 'name', transform: 'none' }, { schemaField: 'dateOfBirth', targetField: 'dob', transform: 'dateISO' },
    { schemaField: 'idNumber', targetField: 'id_number', transform: 'none' }] },
];

/** The example for the document type, limited to fields this schema has. Otherwise each required field maps to its own name. */
export function exampleMapping(documentType: string, schemaFields: DestinationSchemaField[]): { destination: string; entries: DestinationEntry[] } {
  const names = new Set(schemaFields.map((field) => field.name));
  const preset = EXAMPLES.find((item) => item.match.test(documentType));
  const entries = preset?.entries.filter((entry) => names.has(entry.schemaField)) ?? [];
  if (preset && entries.length > 0) return { destination: preset.destination, entries };
  const required = schemaFields.filter((field) => field.required === true);
  return { destination: DEFAULT_DESTINATION, entries: (required.length ? required : schemaFields).map((field) => ({ schemaField: field.name, targetField: field.name, transform: 'none' })) };
}
const MAX_TARGET_LENGTH = 100;

const isRec = (value: unknown): value is Rec => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function readDestination(content: unknown): string {
  const value = isRec(content) ? text(content.destination) : '';
  return DESTINATIONS.some(([key]) => key === value) ? value : DEFAULT_DESTINATION;
}

/** Entries from `entries`; an older `mappings` list (schemaFieldName / apiFieldName) is read so existing data is kept. */
export function readEntries(content: unknown): DestinationEntry[] {
  if (!isRec(content)) return [];
  if (Array.isArray(content.entries)) {
    return content.entries.filter(isRec).map((entry) => ({ schemaField: text(entry.schemaField), targetField: text(entry.targetField), transform: text(entry.transform) || 'none' }));
  }
  if (Array.isArray(content.mappings)) {
    return content.mappings.filter(isRec).map((entry) => ({
      schemaField: text(entry.schemaFieldName) || text(entry.schemaField),
      targetField: text(entry.apiFieldName) || text(entry.targetField),
      transform: (text(entry.transform) || 'none').toLowerCase() === 'dateiso' ? 'dateISO' : (text(entry.transform) || 'none').toLowerCase(),
    }));
  }
  return [];
}

/** The content to store: destination and entries in the server shape, other keys kept, the older keys dropped. */
export function toDestinationContent(content: unknown, destination: string, entries: DestinationEntry[]): Rec {
  const { mappings: _mappings, destinationType: _destinationType, ...rest } = isRec(content) ? content : {};
  const previous = isRec(content) && Array.isArray(content.entries) ? content.entries : [];
  return {
    ...rest,
    destination,
    entries: entries.map((entry, index) => ({ ...(isRec(previous[index]) ? previous[index] : {}), schemaField: entry.schemaField, targetField: entry.targetField, transform: entry.transform })),
  };
}

export function unmappedRequiredFields(content: unknown, schemaFields: DestinationSchemaField[]): string[] {
  const mapped = new Set(readEntries(content).map((entry) => entry.schemaField));
  return schemaFields.filter((field) => field.required && !mapped.has(field.name)).map((field) => field.name);
}

/** Problems that block saving. Unmapped required fields are a warning only, as in the design. */
export function validateDestinationMapping(content: unknown, schemaFields: DestinationSchemaField[]): string[] {
  const entries = readEntries(content);
  const names = new Set(schemaFields.map((field) => field.name));
  const problems: string[] = [];
  if (entries.some((entry) => !entry.schemaField.trim() || !entry.targetField.trim())) problems.push('Every mapping needs a schema field and a target field.');
  entries.filter((entry) => entry.schemaField && !names.has(entry.schemaField)).forEach((entry) => problems.push(`"${entry.schemaField}" is not a field in this schema.`));
  if (entries.some((entry) => entry.targetField.length > MAX_TARGET_LENGTH)) problems.push(`Target fields must be ${MAX_TARGET_LENGTH} characters or fewer.`);
  const targets = entries.map((entry) => entry.targetField.trim()).filter(Boolean);
  if (new Set(targets).size !== targets.length) problems.push('Each target field can be used only once.');
  if (entries.some((entry) => !DESTINATION_TRANSFORMS.some(([value]) => value === entry.transform))) problems.push('Every mapping needs a supported transform.');
  return problems;
}


const line = '#e1e8f0';
const S = {
  note: { color: '#5a6b7f', fontSize: 13, margin: '0 0 12px' },
  ok: { color: '#12805c', fontSize: 13, margin: '12px 0 0' },
  warn: { color: '#a15c00', fontSize: 13, margin: '12px 0 0' },
  bad: { color: '#b91c1c', fontSize: 13, margin: '12px 0 0' },
  control: { border: `1px solid ${line}`, borderRadius: 8, padding: '6px 10px', background: '#f4f7fb', color: 'inherit', font: 'inherit', fontSize: 14 },
  wide: { width: '100%', boxSizing: 'border-box' },
  tableWrap: { overflowX: 'auto', border: `1px solid ${line}`, borderRadius: 12 },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', padding: '10px 16px', background: '#eef3f9', color: '#5a6b7f', fontWeight: 600, fontSize: 13, borderBottom: `1px solid ${line}` },
  td: { textAlign: 'left', padding: '8px 16px', borderBottom: `1px solid ${line}`, verticalAlign: 'middle' },
  actionsCell: { textAlign: 'center', width: 56 },
  actions: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 12 },
  danger: { color: '#c62828' },
} as const;

export function DestinationMappingPanel({ content, schemaFields, documentType = '', editable, onChange }: {
  content: unknown; schemaFields: DestinationSchemaField[]; documentType?: string; editable: boolean; onChange: (next: Rec) => void;
}) {
  const destination = readDestination(content);
  const entries = readEntries(content);
  const unmapped = unmappedRequiredFields(content, schemaFields);
  const problems = validateDestinationMapping(content, schemaFields);

  const write = (nextDestination: string, nextEntries: DestinationEntry[]) => onChange(toDestinationContent(content, nextDestination, nextEntries));
  const patch = (index: number, next: Partial<DestinationEntry>) => write(destination, entries.map((entry, i) => (i === index ? { ...entry, ...next } : entry)));
  function add() {
    const used = new Set(entries.map((entry) => entry.schemaField));
    const field = schemaFields.find((item) => !used.has(item.name)) ?? schemaFields[0];
    write(destination, [...entries, { schemaField: field?.name ?? '', targetField: '', transform: 'none' }]);
  }

  function useExample() {
    const example = exampleMapping(documentType, schemaFields);
    write(example.destination, example.entries);
  }

  return (
    <section aria-label="Destination mapping">
      <p style={S.note}>Which schema field goes to which field in the target system. Target names below are examples. Use the names from your own system.</p>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        Destination
        <select aria-label="Destination" value={destination} disabled={!editable} style={S.control} onChange={(event) => write(event.target.value, entries)}>
          {DESTINATIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <div style={S.tableWrap}>
        <table role="grid" aria-label="Destination mapping grid" style={S.table}>
          <thead>
            <tr>{['Schema field', 'Target field', 'Transform', ''].map((header, index) => <th key={header || index} scope="col" style={S.th}>{header || <span className="sr-only">Actions</span>}</th>)}</tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr><td colSpan={4} style={{ ...S.td, ...S.note, margin: 0 }}>
                No mappings yet. Start from an example and change the target names to the ones in your system.{' '}
                <button type="button" className="e-btn e-outline" disabled={!editable || schemaFields.length === 0} onClick={useExample}>Use example mapping</button>
              </td></tr>
            )}
            {entries.map((entry, index) => {
              const row = index + 1;
              const known = schemaFields.some((field) => field.name === entry.schemaField);
              return (
                <tr key={`mapping-${index}`}>
                  <td style={S.td}>
                    <select aria-label={`Schema field ${row}`} value={entry.schemaField} disabled={!editable} style={S.control} onChange={(event) => patch(index, { schemaField: event.target.value })}>
                      {!known && <option value={entry.schemaField}>{entry.schemaField || 'Select a field'}</option>}
                      {schemaFields.map((field) => <option key={field.name} value={field.name}>{field.name}</option>)}
                    </select>
                  </td>
                  <td style={S.td}>
                    <input aria-label={`Target field ${row}`} className="mono" style={{ ...S.control, ...S.wide }} value={entry.targetField} placeholder="TARGET_FIELD" maxLength={MAX_TARGET_LENGTH} disabled={!editable}
                      aria-invalid={!entry.targetField.trim() || undefined} onChange={(event) => patch(index, { targetField: event.target.value })} />
                  </td>
                  <td style={S.td}>
                    <select aria-label={`Transform ${row}`} value={entry.transform} disabled={!editable} style={S.control} onChange={(event) => patch(index, { transform: event.target.value })}>
                      {DESTINATION_TRANSFORMS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </td>
                  <td style={{ ...S.td, ...S.actionsCell }}>
                    <button type="button" className="e-btn e-outline" style={S.danger} aria-label={`Delete mapping ${row}`} disabled={!editable} onClick={() => write(destination, entries.filter((_, i) => i !== index))}>✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={S.actions}>
        <button type="button" className="e-btn e-outline" disabled={!editable || schemaFields.length === 0} onClick={add}>Add mapping</button>
      </div>
      {unmapped.length > 0
        ? <p style={S.warn} role="status">Required fields not mapped: <b>{unmapped.join(', ')}</b></p>
        : <p style={S.ok}>All required fields are mapped.</p>}
      {problems.length > 0 && <ul aria-label="Mapping problems" style={S.bad}>{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
    </section>
  );
}
