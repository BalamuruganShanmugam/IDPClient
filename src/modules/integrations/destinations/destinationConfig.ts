import { validateStoredFieldMappings } from './payloadMapping';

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
  return { dbType: 'SQL Server', authMode: 'sql', trustServerCertificate: 'false', server: '', database: '', user: '', secret: '', mode: 'create', table: 'ProcessedInvoices', schema: 'dbo', columnMap: '{}', columnNames: '{}', schemaMappings: '{}', columnFormats: '{}', addMissingColumns: 'true', linkField: 'invoiceNumber', childTables: '{}' };
}

export function validate(kind: DestinationKind, name: string, cfg: Record<string, string>): string | null {
  if (!name.trim()) return 'Enter a destination name.';
  if (kind === 'REST API') {
    if (!cfg.url.trim()) return 'Enter an endpoint URL.';
    if (cfg.authType === 'OAuth 2.0 Client Credentials' && (!cfg.tokenUrl.trim() || !cfg.clientId.trim())) return 'Enter the OAuth token URL and client ID.';
    try { JSON.parse(cfg.headers || '{}'); } catch { return 'Custom headers must be valid JSON.'; }
    const mapping = validateStoredFieldMappings(cfg, cfg.format);
    if (mapping) return mapping;
  }
  if (kind === 'Database') {
    if (!cfg.server.trim()) return 'Enter the server or host.';
    if (!cfg.database.trim()) return 'Enter the database name.';
    for (const [schema, m] of Object.entries(readMappings(cfg))) {
      const merged = { ...cfg, ...m };
      if (!isIdentifier((m.table ?? '').trim())) return `${schema}: enter a table name (letters, numbers and underscores).`;
      const problem = validateColumnNames(merged) ?? validateChildTables(merged);
      if (problem) return `${schema}: ${problem}`;
    }
  }
  if (kind === 'SFTP') {
    if (!cfg.host.trim()) return 'Enter the SFTP host.';
    if (!cfg.username.trim()) return 'Enter the SSH username.';
    if (!cfg.destDir.trim()) return 'Enter the target remote directory.';
    const mapping = validateStoredFieldMappings(cfg, cfg.format);
    if (mapping) return mapping;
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

/**
 * The column name the server uses for a field (DestinationOperationsService.UniqueColumnName): unsafe characters become "_",
 * a leading digit gets "F_", at most 60 characters, and a name already in `used` gets "_2", "_3"... Adds the result to `used`.
 */
export function uniqueColumnName(field: string, used: Set<string>): string {
  let name = field.trim().replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  if (!name || /^[0-9]/.test(name)) name = `F_${name}`;
  if (name.length > 60) name = name.slice(0, 60);
  let candidate = name;
  for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = `${name}_${i}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

/** The column each field gets in a new table, in field order: the typed name, or the field name made safe. Same rule as the server. */
export function effectiveColumnNames(fields: string[], typed: Record<string, string>): Record<string, string> {
  const used = new Set<string>();
  const byNorm = new Map(Object.entries(typed).filter(([, v]) => v?.trim()).map(([k, v]) => [k.replace(/[^A-Za-z0-9]/g, '').toLowerCase(), v.trim()]));
  return Object.fromEntries(fields.map((f) => [f, uniqueColumnName(byNorm.get(f.replace(/[^A-Za-z0-9]/g, '').toLowerCase()) ?? f, used)]));
}

/** PascalCase name, safe for SQL. Used for the default key column of a child table. */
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
export const MAPPING_KEYS = ['mode', 'table', 'columnMap', 'columnNames', 'columnFormats', 'addMissingColumns', 'linkField', 'childTables'];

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
  return Object.fromEntries(MAPPING_KEYS.map((k) => [k, k === 'table' ? table : base[k] ?? '']));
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
 * Child tables, following ABBYY FlexiCapture database export: every schema table is exported to
 * its own table, one row per table row, linked to the main row by the document key (linkField) written to `keyColumn`.
 * Stored in "childTables" keyed by the schema path of the source. An empty `table` skips that source.
 */
export type ChildTableSetting = { table: string; keyColumn: string; columnMap: Record<string, string>; formats: Record<string, string>; itemColumn?: string };
export type ChildSourceRef = { name: string; columns: { name: string }[] };

export function readChildTables(cfg: Record<string, string>): Record<string, ChildTableSetting> {
  try { return JSON.parse(cfg.childTables || '{}') as Record<string, ChildTableSetting>; } catch { return {}; }
}

const normalizeName = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

/**
 * Starting settings for a source, named like ABBYY's automatic tables: after the main table and the schema part.
 * Every column is listed with a blank name: in Create Tables mode blank means the field's own name (shown as the placeholder),
 * in Existing Tables mode it means not mapped until a column is chosen.
 */
export function defaultChildTable(cfg: Record<string, string>, source: ChildSourceRef): ChildTableSetting {
  return {
    table: `${cfg.table?.trim() || 'Documents'}_${safeTableName(source.name)}`.slice(0, 64),
    keyColumn: suggestColumn(cfg.linkField || 'invoiceNumber'),
    columnMap: Object.fromEntries(source.columns.map((c) => [c.name, ''])),
    formats: {},
  };
}

/** The columns a child table writes: in Create Tables mode a blank name is the field name made safe (as the server does). */
export function childColumnNames(setting: ChildTableSetting, create: boolean): Record<string, string> {
  const map = setting.columnMap ?? {};
  if (!create) return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, (v ?? '').trim()]).filter(([, v]) => v));
  const used = new Set<string>();
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, uniqueColumnName((v ?? '').trim() || k, used)]));
}

/** Child-table settings for every source of the schema: stored settings where they exist, otherwise the defaults. */
export function initialChildTables(cfg: Record<string, string>, sources: ChildSourceRef[]): Record<string, ChildTableSetting> {
  const stored = readChildTables(cfg);
  return Object.fromEntries(sources.map((source) => [source.name, stored[source.name] ?? defaultChildTable(cfg, source)]));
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
  const create = cfg.mode !== 'existing';
  for (const [source, setting] of Object.entries(readChildTables(cfg))) {
    const table = (setting.table ?? '').trim();
    if (!table) continue;
    if (!isIdentifier(table)) return `${source}: table name can use letters, numbers and underscores only.`;
    if (table.toLowerCase() === (cfg.table ?? '').trim().toLowerCase() || tables.has(table.toLowerCase())) return `${source}: use a table name of its own.`;
    tables.add(table.toLowerCase());
    if (!isIdentifier((setting.keyColumn ?? '').trim())) return `${source}: enter a valid key column.`;
    const typed = Object.values(setting.columnMap ?? {}).map((c) => (c ?? '').trim()).filter(Boolean);
    if (typed.some((c) => !isIdentifier(c))) return `${source}: column names can use letters, numbers and underscores only.`;
    if (new Set(typed.map((c) => c.toLowerCase())).size !== typed.length) return `${source}: each column name, including the key and item number columns, must be different.`;
    const columns = Object.values(childColumnNames(setting, create));
    if (columns.length === 0) return `${source}: map at least one field to a column, or clear the table name to skip it.`;
    if (columns.some((c) => !isIdentifier(c))) return `${source}: column names can use letters, numbers and underscores only.`;
    const item = (setting.itemColumn ?? '').trim();
    if (item && !isIdentifier(item)) return `${source}: the item number column can use letters, numbers and underscores only.`;
    const all = [...columns, setting.keyColumn.trim(), ...(item ? [item] : [])].map((c) => c.toLowerCase());
    if (new Set(all).size !== all.length) return `${source}: each column name, including the key and item number columns, must be different.`;
  }
  return null;
}
