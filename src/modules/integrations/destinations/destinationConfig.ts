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
  if (kind === 'REST API') return { format: 'JSON', method: 'POST', url: '', authType: 'Bearer Token', tokenUrl: '', clientId: '', secret: '' };
  if (kind === 'SFTP') return { host: '', port: '22', authType: 'SSH Key', username: '', secret: '', destDir: '', format: 'JSON', namingPattern: '{docType}_{id}_{date:yyyyMMdd_HHmmss}.{ext}', includeOriginalPdf: 'true' };
  return { dbType: 'SQL Server', authMode: 'sql', trustServerCertificate: 'false', server: '', database: '', user: '', secret: '', table: 'ProcessedInvoices', schema: 'dbo', columnMap: '{}', schemaMappings: '{}', excludedFields: '[]', linkField: 'invoiceNumber', childTables: '{}' };
}

export function validate(kind: DestinationKind, name: string, cfg: Record<string, string>): string | null {
  if (!name.trim()) return 'Enter a destination name.';
  if (kind === 'REST API') {
    if (!cfg.url.trim()) return 'Enter an endpoint URL.';
    if (cfg.authType === 'OAuth 2.0 Client Credentials' && (!cfg.tokenUrl.trim() || !cfg.clientId.trim())) return 'Enter the OAuth token URL and client ID.';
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

/**
 * The column each included field gets in a table Bold IDP creates, in field order: the chosen name as typed, or else the field name
 * made safe and different from every chosen name. Same rule as the server. Excluded fields get no column.
 */
export function effectiveColumnNames(fields: string[], typed: Record<string, string>, excluded: string[] = []): Record<string, string> {
  const norm = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const skip = new Set(excluded.map(norm));
  const byNorm = new Map(Object.entries(typed).filter(([, v]) => v?.trim()).map(([k, v]) => [norm(k), v.trim()]));
  const used = new Set([...byNorm.values()].map((v) => v.toLowerCase()));
  return Object.fromEntries(fields.filter((f) => !skip.has(norm(f))).map((f) => [f, byNorm.get(norm(f)) ?? uniqueColumnName(f, used)]));
}

/** Fields left out of the main table ("excludedFields", a JSON list). */
export function readExcluded(cfg: Record<string, string>): string[] {
  try { const v = JSON.parse(cfg.excludedFields || '[]') as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; }
}

export function setExcluded(cfg: Record<string, string>, field: string, exclude: boolean): string {
  const rest = readExcluded(cfg).filter((f) => f !== field);
  return JSON.stringify(exclude ? [...rest, field] : rest);
}

/** PascalCase name, safe for SQL. Used for the default key column of a child table. */
export function suggestColumn(field: string): string {
  const joined = field.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  if (!joined) return 'Field';
  return /^[0-9]/.test(joined) ? `F_${joined}` : joined;
}

const RESERVED = ['idpdocumentid', 'idprownumber'];

/** The chosen columns of the included fields: safe names, not Bold IDP's own columns, one field per column. */
export function validateColumnNames(cfg: Record<string, string>): string | null {
  const excluded = new Set(readExcluded(cfg));
  const names = Object.entries(readColumnMap(cfg)).filter(([f]) => !excluded.has(f)).map(([, n]) => (n ?? '').trim()).filter(Boolean);
  if (names.some((n) => !isIdentifier(n))) return 'Column names can use letters, numbers and underscores only.';
  const reserved = names.find((n) => RESERVED.includes(n.toLowerCase()));
  if (reserved) return `${reserved} is a column Bold IDP keeps for itself; choose another name.`;
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return 'Each field needs a column of its own.';
  return null;
}

/** Per-document-schema table settings. One database connection holds one of these for each schema. */
export const MAPPING_KEYS = ['table', 'columnMap', 'excludedFields', 'linkField', 'childTables', 'expectExisting'];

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
 * its own table, one row per table row. A table Bold IDP creates or manages links its rows to the document by IdpDocumentId, so it
 * needs no key; someone else's table is linked by the document key (linkField) written to `keyColumn`.
 * Stored in "childTables" keyed by the schema path of the source. An empty `table` skips that source.
 */
export type ChildTableSetting = {
  table: string; keyColumn: string; columnMap: Record<string, string>; itemColumn?: string;
  /** Columns left out. */
  excluded?: string[];
  /** The table is someone else's: if it is gone, exports stop instead of creating it. */
  expectExisting?: boolean;
  /** Older saved settings only; no longer used. */
  formats?: Record<string, string>;
};
export type ChildSourceRef = { name: string; columns: { name: string }[] };

export function readChildTables(cfg: Record<string, string>): Record<string, ChildTableSetting> {
  try { return JSON.parse(cfg.childTables || '{}') as Record<string, ChildTableSetting>; } catch { return {}; }
}

const normalizeName = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

/**
 * Starting settings for a source, named like ABBYY's automatic tables: after the main table and the schema part.
 * Every column is listed with a blank name: for a table Bold IDP creates or manages blank means the field's own name (shown as the
 * placeholder); for someone else's table it means not written until a column is chosen.
 */
export function defaultChildTable(cfg: Record<string, string>, source: ChildSourceRef): ChildTableSetting {
  return {
    table: `${cfg.table?.trim() || 'Documents'}_${safeTableName(source.name)}`.slice(0, 64),
    keyColumn: '',
    columnMap: Object.fromEntries(source.columns.map((c) => [c.name, ''])),
  };
}

/**
 * The columns a child table writes. An excluded column is left out. A blank name is the field name made safe (as the server does),
 * which only a table Bold IDP creates or manages receives; with `chosenOnly` (someone else's table) a blank column is not written.
 */
export function childColumnNames(setting: ChildTableSetting, chosenOnly = false): Record<string, string> {
  const map = setting.columnMap ?? {};
  const skip = new Set((setting.excluded ?? []).map((e) => e.toLowerCase()));
  const kept = Object.entries(map).filter(([k]) => !skip.has(k.toLowerCase()));
  if (chosenOnly) return Object.fromEntries(kept.map(([k, v]) => [k, (v ?? '').trim()]).filter(([, v]) => v));
  const used = new Set([(setting.keyColumn ?? '').trim(), ...kept.map(([, v]) => (v ?? '').trim())].filter(Boolean).map((v) => v.toLowerCase()));
  return Object.fromEntries(kept.map(([k, v]) => [k, (v ?? '').trim() || uniqueColumnName(k, used)]));
}

/** Child-table settings for every source of the schema: stored settings where they exist, otherwise the defaults. */
export function initialChildTables(cfg: Record<string, string>, sources: ChildSourceRef[]): Record<string, ChildTableSetting> {
  const stored = readChildTables(cfg);
  // Saved settings are always kept, also those of a table not in `sources` (a schema still loading must never drop them).
  return { ...stored, ...Object.fromEntries(sources.filter((source) => !stored[source.name]).map((source) => [source.name, defaultChildTable(cfg, source)])) };
}

export function setChildTable(cfg: Record<string, string>, source: string, patch: Partial<ChildTableSetting>): string {
  const all = readChildTables(cfg);
  const current = all[source] ?? { table: '', keyColumn: '', columnMap: {} };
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
    const key = (setting.keyColumn ?? '').trim();
    if (key && !isIdentifier(key)) return `${source}: the key column can use letters, numbers and underscores only.`;
    const skip = new Set((setting.excluded ?? []).map((e) => e.toLowerCase()));
    const typed = Object.entries(setting.columnMap ?? {}).filter(([k]) => !skip.has(k.toLowerCase())).map(([, c]) => (c ?? '').trim()).filter(Boolean);
    if (typed.some((c) => !isIdentifier(c))) return `${source}: column names can use letters, numbers and underscores only.`;
    const reserved = [...typed, (setting.keyColumn ?? '').trim()].find((c) => RESERVED.includes(c.toLowerCase()));
    if (reserved) return `${source}: ${reserved} is a column Bold IDP keeps for itself; choose another name.`;
    if (new Set(typed.map((c) => c.toLowerCase())).size !== typed.length) return `${source}: each column name, including the key and item number columns, must be different.`;
    const columns = Object.values(childColumnNames(setting));
    if (columns.length === 0) return `${source}: include at least one column, or clear the table name to skip it.`;
    if (columns.some((c) => !isIdentifier(c))) return `${source}: column names can use letters, numbers and underscores only.`;
    const item = (setting.itemColumn ?? '').trim();
    if (item && !isIdentifier(item)) return `${source}: the item number column can use letters, numbers and underscores only.`;
    const all = [...columns, ...(key ? [key] : []), ...(item ? [item] : [])].map((c) => c.toLowerCase());
    if (new Set(all).size !== all.length) return `${source}: each column name, including the key and item number columns, must be different.`;
  }
  return null;
}
