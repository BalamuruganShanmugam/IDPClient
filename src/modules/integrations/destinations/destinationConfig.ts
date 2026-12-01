export type DestinationKind = 'REST API' | 'Database' | 'SFTP';

export const KIND_TO_API: Record<DestinationKind, { destinationType: string; authMethod: string }> = {
  'REST API': { destinationType: 'RESTWebhook', authMethod: 'BearerToken' },
  Database: { destinationType: 'SqlDatabase', authMethod: 'EnvironmentVariable' },
  SFTP: { destinationType: 'SFTP', authMethod: 'SSHKey' },
};

export function kindFromApi(destinationType: string): DestinationKind | null {
  const entry = Object.entries(KIND_TO_API).find(([, v]) => v.destinationType === destinationType);
  return entry ? (entry[0] as DestinationKind) : null;
}

export function defaultsFor(kind: DestinationKind): Record<string, string> {
  if (kind === 'REST API') return { format: 'JSON', method: 'POST', url: '', authType: 'Bearer Token', tokenUrl: '', clientId: '', secret: '', headers: '{}' };
  if (kind === 'SFTP') return { host: '', port: '22', authType: 'SSH Key', username: '', secret: '', destDir: '', format: 'JSON', namingPattern: '{docType}_{id}_{date:yyyyMMdd_HHmmss}.{ext}', includeOriginalPdf: 'true' };
  return { dbType: 'SQL Server', authMode: 'sql', trustServerCertificate: 'false', server: '', database: '', user: '', secret: '', mode: 'create', table: 'ProcessedInvoices', schema: 'dbo', columnMap: '{}', columnNames: '{}', schemaMappings: '{}', columnFormats: '{}', addMissingColumns: 'false', lineItemsTable: 'InvoiceLines', lineItemsKey: 'InvoiceNumber', linkField: 'invoiceNumber', lineItemsMap: JSON.stringify(LINE_ITEM_DEFAULT_MAP), lineItemsFormats: '{}' };
}

export function validate(kind: DestinationKind, name: string, cfg: Record<string, string>): string | null {
  if (!name.trim()) return 'Enter a destination name.';
  if (kind === 'REST API') {
    if (!cfg.url.trim()) return 'Enter an endpoint URL.';
    if (cfg.authType === 'OAuth 2.0 Client Credentials' && (!cfg.tokenUrl.trim() || !cfg.clientId.trim())) return 'Enter the OAuth token URL and client ID.';
    try { JSON.parse(cfg.headers || '{}'); } catch { return 'Custom headers must be valid JSON.'; }
  }
  if (kind === 'Database') {
    if (!cfg.server.trim()) return 'Enter the server or host.';
    if (!cfg.database.trim()) return 'Enter the database name.';
    for (const [schema, m] of Object.entries(readMappings(cfg))) {
      const merged = { ...cfg, ...m };
      if (!isIdentifier((m.table ?? '').trim())) return `${schema}: enter a table name (letters, numbers and underscores).`;
      // A mapping with child tables (one per schema table, group or multiple-items field) replaces the single line-items table.
      const problem = validateColumnNames(merged) ?? (merged.childTables ? validateChildTables(merged) : validateLineItems(merged));
      if (problem) return `${schema}: ${problem}`;
    }
  }
  if (kind === 'SFTP') {
    if (!cfg.host.trim()) return 'Enter the SFTP host.';
    if (!cfg.username.trim()) return 'Enter the SSH username.';
    if (!cfg.destDir.trim()) return 'Enter the target remote directory.';
  }
  return null;
}

export const SAMPLE_FIELDS: Record<string, string> = { documentType: 'Invoice', invoiceNumber: 'INV-1001', vendorName: 'Contoso Ltd', currency: 'USD', totalAmount: '1250' };

export function sampleFileName(pattern: string, format: string, fields: Record<string, string> = SAMPLE_FIELDS): string {
  const ext = { JSON: 'json', XML: 'xml', CSV: 'csv', Excel: 'xlsx' }[format] ?? 'json';
  const id = fields.invoiceNumber || fields.documentNumber || 'DOC-1';
  return pattern.replace('{docType}', fields.documentType || 'Invoice').replace('{id}', id).replace(/\{date:[^}]*\}/, '20260101_120000').replace('{ext}', ext);
}

const xmlEscape = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xmlName = (k: string) => (/^[A-Za-z_][\w.-]*$/.test(k) ? k : 'Field');

export function samplePayload(format: string, fields: Record<string, string> = SAMPLE_FIELDS): string {
  if (format === 'XML') return `<Document>\n${Object.entries(fields).map(([k, v]) => `  <${xmlName(k)}>${xmlEscape(v)}</${xmlName(k)}>`).join('\n')}\n</Document>`;
  if (format === 'CSV') {
    const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const entries = Object.entries(fields);
    return `${entries.map(([k]) => q(k)).join(',')}\n${entries.map(([, v]) => q(v)).join(',')}`;
  }
  if (format === 'Excel') {
    const entries = Object.entries(fields);
    const name = sampleFileName('{docType}_{id}_{date:yyyyMMdd_HHmmss}.{ext}', 'Excel', fields);
    const rule = '-'.repeat(60);
    return `[Microsoft Excel OpenXML Workbook (.xlsx) Preview]\n${rule}\nWorkbook: ${name}\nSheet 1: "Document"\n  | Field | Value |\n${entries.map(([k, v]) => `  | ${k} | ${v} |`).join('\n')}\n${rule}`;
  }
  return JSON.stringify(fields, null, 2);
}

export const DOCUMENT_FIELDS = ['invoiceNumber', 'invoiceDate', 'vendorName', 'currency', 'netAmount', 'taxAmount', 'totalAmount'];

export function readColumnMap(cfg: Record<string, string>): Record<string, string> {
  try { return JSON.parse(cfg.columnMap || '{}') as Record<string, string>; } catch { return {}; }
}

/** Stores the map as field -> column. Choosing a field for a column replaces any earlier field mapped to it. */
export function setColumnField(cfg: Record<string, string>, column: string, field: string): string {
  const map = Object.fromEntries(Object.entries(readColumnMap(cfg)).filter(([, col]) => col !== column));
  if (field) map[field] = column;
  return JSON.stringify(map);
}

export const FIELD_FORMATS: { value: string; label: string }[] = [
  { value: '', label: 'As is' },
  { value: 'number:0', label: 'Number, 0 decimals' },
  { value: 'number:2', label: 'Number, 2 decimals' },
  { value: 'number:4', label: 'Number, 4 decimals' },
  { value: 'date:yyyy-MM-dd', label: 'Date yyyy-MM-dd' },
  { value: 'date:dd/MM/yyyy', label: 'Date dd/MM/yyyy' },
  { value: 'date:MM/dd/yyyy', label: 'Date MM/dd/yyyy' },
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'lower', label: 'lowercase' },
  { value: 'trim', label: 'Trim spaces' },
];

export const LINE_ITEM_FIELDS = ['description', 'quantity', 'unitPrice', 'amount'];

export const LINE_ITEM_DEFAULT_MAP: Record<string, string> = { description: 'Description', quantity: 'Quantity', unitPrice: 'UnitPrice', amount: 'Amount' };

export function readJsonMap(cfg: Record<string, string>, key: string): Record<string, string> {
  try { return JSON.parse(cfg[key] || '{}') as Record<string, string>; } catch { return {}; }
}

export function setJsonMapEntry(cfg: Record<string, string>, key: string, entry: string, value: string): string {
  const map = readJsonMap(cfg, key);
  if (value) map[entry] = value; else delete map[entry];
  return JSON.stringify(map);
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
export const isIdentifier = (v: string) => IDENTIFIER.test(v);

/** Returns a message when the line-items table settings are incomplete or unsafe. */
export function validateLineItems(cfg: Record<string, string>): string | null {
  if (!cfg.lineItemsTable?.trim()) return null;
  if (!isIdentifier(cfg.lineItemsTable.trim())) return 'Line items table name can use letters, numbers and underscores only.';
  if (!isIdentifier((cfg.lineItemsKey ?? '').trim())) return 'Enter a valid key column for the line items table.';
  const map = readJsonMap(cfg, 'lineItemsMap');
  if (Object.keys(map).length === 0) return 'Map at least one line item field to a column.';
  if (Object.values(map).some((c) => !isIdentifier(c))) return 'Line item column names can use letters, numbers and underscores only.';
  return null;
}

/** Default column name for an extracted field: words joined in PascalCase, safe for SQL. */
export function suggestColumn(field: string): string {
  const joined = field.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  if (!joined) return 'Field';
  return /^[0-9]/.test(joined) ? `F_${joined}` : joined;
}

export function validateColumnNames(cfg: Record<string, string>): string | null {
  if (cfg.mode === 'existing') return null;
  const names = Object.values(readJsonMap(cfg, 'columnNames')).map((n) => n.trim()).filter(Boolean);
  if (names.some((n) => !isIdentifier(n))) return 'Column names can use letters, numbers and underscores only.';
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return 'Each column name must be different.';
  return null;
}

/** Per-document-schema table settings. One database connection holds one of these for each schema. */
export const MAPPING_KEYS = ['mode', 'table', 'columnMap', 'columnNames', 'columnFormats', 'addMissingColumns', 'lineItemsTable', 'lineItemsKey', 'linkField', 'lineItemsMap', 'lineItemsFormats', 'childTables'];

export function readMappings(cfg: Record<string, string>): Record<string, Record<string, string>> {
  try { return JSON.parse(cfg.schemaMappings || '{}') as Record<string, Record<string, string>>; } catch { return {}; }
}

/** Table name for a schema with no choice made yet; the server uses the same rule. */
export const safeTableName = (schema: string) => {
  const n = schema.trim().replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'Documents';
  return /^[0-9]/.test(n) ? `F_${n}` : n;
};

export function defaultMapping(schema: string): Record<string, string> {
  const base = defaultsFor('Database');
  const table = safeTableName(schema);
  return Object.fromEntries(MAPPING_KEYS.map((k) => [k, k === 'table' ? table : k === 'lineItemsTable' ? `${table}Lines` : base[k] ?? '']));
}

/** The connection settings with one schema's table settings laid over them (what the mapping editor and the server see). */
export function mappingView(cfg: Record<string, string>, schema: string): Record<string, string> {
  return { ...cfg, ...defaultMapping(schema), ...readMappings(cfg)[schema] };
}

export function setMappingKey(cfg: Record<string, string>, schema: string, key: string, value: string): string {
  const all = readMappings(cfg);
  all[schema] = { ...defaultMapping(schema), ...all[schema], [key]: value };
  return JSON.stringify(all);
}

/**
 * Child tables, following ABBYY FlexiCapture database export: every schema table, group and multiple-items field is exported to
 * its own table, one row per table row or item, linked to the main row by the document key (linkField) written to `keyColumn`.
 * Stored in "childTables" keyed by the schema path of the source. An empty `table` skips that source.
 */
export type ChildTableSetting = { table: string; keyColumn: string; columnMap: Record<string, string>; formats: Record<string, string> };
export type ChildSourceRef = { name: string; columns: { name: string }[] };

export function readChildTables(cfg: Record<string, string>): Record<string, ChildTableSetting> {
  try { return JSON.parse(cfg.childTables || '{}') as Record<string, ChildTableSetting>; } catch { return {}; }
}

const normalizeName = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

/** Starting settings for a source, named like ABBYY's automatic tables: after the main table and the schema part. */
export function defaultChildTable(cfg: Record<string, string>, source: ChildSourceRef): ChildTableSetting {
  return {
    table: `${cfg.table?.trim() || 'Documents'}_${safeTableName(source.name)}`.slice(0, 64),
    keyColumn: suggestColumn(cfg.linkField || 'invoiceNumber'),
    columnMap: Object.fromEntries(source.columns.map((c) => [c.name, suggestColumn(c.name)])),
    formats: {},
  };
}

/**
 * Child-table settings for every source of the schema. A source never set up gets its defaults; the first table source of a
 * mapping saved before child tables keeps that mapping's line-items table, key and columns, so existing deliveries keep their target.
 */
export function initialChildTables(cfg: Record<string, string>, sources: ChildSourceRef[]): Record<string, ChildTableSetting> {
  const stored = readChildTables(cfg);
  const legacyMap = readJsonMap(cfg, 'lineItemsMap');
  const legacyFormats = readJsonMap(cfg, 'lineItemsFormats');
  const legacySource = cfg.childTables ? undefined : sources.find((s) => s.columns.length > 1 && /items$/i.test(s.name)) ?? sources.find((s) => s.columns.length > 1);
  const result: Record<string, ChildTableSetting> = {};
  for (const source of sources) {
    if (stored[source.name]) { result[source.name] = stored[source.name]; continue; }
    const base = defaultChildTable(cfg, source);
    if (source === legacySource && cfg.lineItemsTable?.trim()) {
      const columnMap: Record<string, string> = {};
      const formats: Record<string, string> = {};
      for (const column of source.columns) {
        const legacyKey = Object.keys(legacyMap).find((k) => normalizeName(k) === normalizeName(column.name));
        columnMap[column.name] = legacyKey ? legacyMap[legacyKey] : '';
        if (legacyKey && legacyFormats[legacyKey]) formats[column.name] = legacyFormats[legacyKey];
      }
      result[source.name] = { table: cfg.lineItemsTable.trim(), keyColumn: cfg.lineItemsKey?.trim() || base.keyColumn, columnMap, formats };
    } else {
      result[source.name] = base;
    }
  }
  return result;
}

export function setChildTable(cfg: Record<string, string>, source: string, patch: Partial<ChildTableSetting>): string {
  const all = readChildTables(cfg);
  const current = all[source] ?? { table: '', keyColumn: '', columnMap: {}, formats: {} };
  all[source] = { ...current, ...patch };
  return JSON.stringify(all);
}

/** Returns a message when a child table that will be written is incomplete or unsafe. */
export function validateChildTables(cfg: Record<string, string>): string | null {
  const tables = new Set<string>();
  for (const [source, setting] of Object.entries(readChildTables(cfg))) {
    const table = (setting.table ?? '').trim();
    if (!table) continue;
    if (!isIdentifier(table)) return `${source}: table name can use letters, numbers and underscores only.`;
    if (table.toLowerCase() === (cfg.table ?? '').trim().toLowerCase() || tables.has(table.toLowerCase())) return `${source}: use a table name of its own.`;
    tables.add(table.toLowerCase());
    if (!isIdentifier((setting.keyColumn ?? '').trim())) return `${source}: enter a valid key column.`;
    const columns = Object.values(setting.columnMap ?? {}).map((c) => c.trim()).filter(Boolean);
    if (columns.length === 0) return `${source}: map at least one field to a column, or clear the table name to skip it.`;
    if (columns.some((c) => !isIdentifier(c))) return `${source}: column names can use letters, numbers and underscores only.`;
    const all = [...columns, setting.keyColumn.trim()].map((c) => c.toLowerCase());
    if (new Set(all).size !== all.length) return `${source}: each column name, including the key column, must be different.`;
  }
  return null;
}
