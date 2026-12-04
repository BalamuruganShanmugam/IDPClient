/**
 * Field mapping for destinations that send the schema-shaped payload (REST API and SFTP).
 *
 * Stored in the destination config as "fieldMappings": one rule set per document schema, keyed by dotted schema path
 * (`invoiceNumber`, a group `Payment` and its member `Payment.dueDate`, a table `LineItems` and its column `LineItems.amount`).
 * A field with no rule is sent unchanged. The server applies the same rules (PayloadFieldMapper), so the preview built here is
 * what is delivered.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

/** A field's outbound name and whether it is left out. Values are sent as reviewed (older saved rules may still carry a format; it is ignored). */
export type FieldRule = { name?: string; format?: string; exclude?: boolean };
export type FieldRules = Record<string, FieldRule>;

export const FIELD_MAPPINGS_KEY = 'fieldMappings';

/** One node of the schema, as it appears in the payload. */
export type PayloadNode = { path: string; name: string; label: string; kind: 'value' | 'group' | 'table'; children: PayloadNode[] };
type RawField = { name?: string; displayName?: string; type?: string; children?: RawField[] };

export function payloadTree(raw: RawField[], prefix = ''): PayloadNode[] {
  return raw.filter((f) => f.name).map((f) => {
    const name = f.name as string;
    const path = prefix ? `${prefix}.${name}` : name;
    const children = Array.isArray(f.children) ? f.children : [];
    const kind = f.type === 'table' ? 'table' : f.type === 'object' ? 'group' : 'value';
    // Table rows hold one value per column, as the export builds them.
    const nested = kind === 'table'
      ? children.filter((c) => c.name).map((c) => ({ path: `${path}.${c.name}`, name: c.name as string, label: c.displayName || (c.name as string), kind: 'value' as const, children: [] }))
      : kind === 'group' ? payloadTree(children, path) : [];
    return { path, name, label: f.displayName || name, kind, children: nested };
  });
}

/* ---------- stored rules ---------- */

export function readFieldMappings(cfg: Record<string, string>): Record<string, FieldRules> {
  try {
    const parsed = JSON.parse(cfg[FIELD_MAPPINGS_KEY] || '{}') as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, FieldRules> : {};
  } catch { return {}; }
}

const norm = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

export function fieldRulesFor(cfg: Record<string, string>, schema: string): FieldRules {
  if (!schema) return {};
  const all = readFieldMappings(cfg);
  return all[schema] ?? Object.entries(all).find(([k]) => norm(k) === norm(schema))?.[1] ?? {};
}

/** Updates one rule; a rule with nothing set is removed so the stored config only holds real changes. */
export function setFieldRule(cfg: Record<string, string>, schema: string, path: string, patch: FieldRule): string {
  const all = readFieldMappings(cfg);
  const rules = { ...(all[schema] ?? {}) };
  const next: FieldRule = { ...rules[path], ...patch };
  const clean: FieldRule = {};
  if (next.name?.trim()) clean.name = next.name;
  if (next.exclude) clean.exclude = true;
  if (Object.keys(clean).length) rules[path] = clean; else delete rules[path];
  if (Object.keys(rules).length) all[schema] = rules; else delete all[schema];
  return JSON.stringify(all);
}

/* ---------- applying rules (mirrors PayloadFieldMapper on the server) ---------- */

const ruleOf = (rules: FieldRules, path: string): FieldRule | undefined =>
  rules[path] ?? Object.entries(rules).find(([k]) => k.toLowerCase() === path.toLowerCase())?.[1];

export function applyFieldMapping(payload: JsonObject, rules: FieldRules): JsonObject {
  return mapObject(payload, '', rules);
}

function mapObject(obj: JsonObject, prefix: string, rules: FieldRules): JsonObject {
  const out: JsonObject = {};
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const rule = ruleOf(rules, path);
    if (rule?.exclude) continue;
    const name = rule?.name?.trim() || key;
    let target = name;
    for (let i = 2; target in out; i++) target = `${name}_${i}`;
    out[target] = mapValue(value, path, rules);
  }
  return out;
}

function mapValue(value: Json, path: string, rules: FieldRules): Json {
  if (Array.isArray(value)) return value.map((v) => mapValue(v, path, rules));
  if (value !== null && typeof value === 'object') return mapObject(value, path, rules);
  return value;
}

/* ---------- preview data ---------- */

/**
 * A schema-shaped payload for the preview when the server has none for the chosen document: values are taken from the document's
 * fields where the names match, otherwise sample text. Tables get one sample row.
 */
export function samplePayloadFromTree(tree: PayloadNode[], values: Record<string, string> = {}): JsonObject {
  const lookup = new Map(Object.entries(values).map(([k, v]) => [norm(k), v]));
  const valueOf = (n: PayloadNode) => lookup.get(norm(n.path)) ?? lookup.get(norm(n.name)) ?? lookup.get(norm(n.label)) ?? `Sample ${n.label}`;
  const build = (nodes: PayloadNode[]): JsonObject => Object.fromEntries(nodes.map((n) => [n.name,
    n.kind === 'table' ? [build(n.children)] : n.kind === 'group' ? build(n.children) : valueOf(n)]));
  return build(tree);
}

/* ---------- rendering, per file type (mirrors StructuredPayload on the server) ---------- */

const xmlEscape = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xmlName = (k: string) => (/^[A-Za-z_][\w.-]*$/.test(k) ? k : k.replace(/[^\w.-]/g, '_').replace(/^([^A-Za-z_])/, '_$1'));

function xmlElement(name: string, value: Json, indent: string): string {
  const tag = xmlName(name);
  if (Array.isArray(value)) {
    if (value.length === 0) return `${indent}<${tag} />`;
    const items = value.map((v) => xmlElement(v !== null && typeof v === 'object' && !Array.isArray(v) ? 'Row' : 'Value', v, `${indent}  `));
    return `${indent}<${tag}>\n${items.join('\n')}\n${indent}</${tag}>`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) return `${indent}<${tag} />`;
    return `${indent}<${tag}>\n${entries.map(([k, v]) => xmlElement(k, v, `${indent}  `)).join('\n')}\n${indent}</${tag}>`;
  }
  return `${indent}<${tag}>${value === null ? '' : xmlEscape(String(value))}</${tag}>`;
}

/** Nested values flattened to indexed paths, one record per document: "LineItems[2].Amount". */
export function flattenPayload(payload: JsonObject): [string, string][] {
  const cells: [string, string][] = [];
  const walk = (path: string, value: Json) => {
    if (Array.isArray(value)) value.forEach((v, i) => walk(`${path}[${i + 1}]`, v));
    else if (value !== null && typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(`${path}.${k}`, v));
    else cells.push([path, value === null ? '' : String(value)]);
  };
  Object.entries(payload).forEach(([k, v]) => walk(k, v));
  return cells;
}

/**
 * The workbook the server writes (DocumentDataExport.Sheets): a Document sheet of Field / Value rows (group members as Group.Field)
 * and one sheet per table, with its column headers and one row per table row.
 */
export function workbookSheets(payload: JsonObject): { name: string; rows: string[][] }[] {
  const values: string[][] = [['Field', 'Value']];
  const tables: { name: string; rows: string[][] }[] = [];
  const text = (v: Json) => (v === null || typeof v === 'object' ? '' : String(v));
  const walk = (node: JsonObject, prefix: string) => Object.entries(node).forEach(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      if (value.every((r) => r !== null && typeof r === 'object' && !Array.isArray(r))) {
        const rows = value as JsonObject[];
        const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
        tables.push({ name: key, rows: [columns, ...rows.map((r) => columns.map((c) => text(r[c] ?? null)))] });
      } else values.push([path, value.map(text).join('; ')]);
    } else if (value !== null && typeof value === 'object') walk(value, path);
    else values.push([path, text(value)]);
  });
  walk(payload, '');
  return [{ name: 'Document', rows: values }, ...tables];
}

const csvCell = (v: string) => `"${(v.length > 0 && '=+-@\t\r'.includes(v[0]) ? `'${v}` : v).replace(/"/g, '""')}"`;

export function renderPayload(format: string, payload: JsonObject, fileName = 'Document.xlsx'): string {
  if (format === 'XML') return `<?xml version="1.0" encoding="UTF-8"?>\n${xmlElement('Document', payload, '')}`;
  if (format === 'CSV') {
    const cells = flattenPayload(payload);
    return `${cells.map(([k]) => csvCell(k)).join(',')}\n${cells.map(([, v]) => csvCell(v)).join(',')}`;
  }
  if (format === 'Excel') {
    const rule = '-'.repeat(60);
    const sheets = workbookSheets(payload);
    const body = sheets.map((sheet, i) => `Sheet ${i + 1}: "${sheet.name}"\n${sheet.rows.map((r) => `  | ${r.join(' | ')} |`).join('\n')}`).join('\n\n');
    return `[Microsoft Excel Workbook (.xlsx) Preview]\n${rule}\nWorkbook: ${fileName}\n${body}\n${rule}`;
  }
  return JSON.stringify(payload, null, 2);
}

/* ---------- names per file type ---------- */

export type OutputStyle = 'JSON' | 'XML' | 'CSV' | 'Excel';

export const NAME_LABEL: Record<OutputStyle, string> = { JSON: 'JSON Key', XML: 'XML Element', CSV: 'Column Header', Excel: 'Column Header' };

/** Where a field lands in the output, written the way the file type shows it. */
export function outputPath(segments: { name: string; table: boolean }[], format: string): string {
  if (format === 'XML') return segments.map((s) => (s.table ? `${s.name}/Row` : s.name)).join('/');
  if (format === 'CSV' || format === 'Excel') return segments.map((s) => (s.table ? `${s.name}[1]` : s.name)).join('.');
  return segments.map((s) => (s.table ? `${s.name}[]` : s.name)).join('.');
}

const XML_NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/** Message for a name the file type cannot use, or null. */
export function checkName(name: string, format: string): string | null {
  if (format === 'XML' && !XML_NAME.test(name)) return 'XML element names start with a letter or underscore and use letters, numbers, _ . - only.';
  if ((format === 'CSV' || format === 'Excel') && /[.[\]"]/.test(name)) return 'Column headers cannot contain . [ ] or ".';
  if (format === 'JSON' && name.trim() !== name) return 'JSON keys cannot start or end with spaces.';
  return null;
}

/** Validates the rules of one schema against its tree: names valid for the file type, unique among included siblings, something included. */
export function validateFieldRules(schema: string, tree: PayloadNode[], rules: FieldRules, format: string): string | null {
  const walk = (nodes: PayloadNode[]): string | null => {
    const seen = new Set<string>();
    for (const n of nodes) {
      const rule = ruleOf(rules, n.path);
      if (rule?.exclude) continue;
      const name = rule?.name?.trim() || n.name;
      const problem = rule?.name?.trim() ? checkName(name, format) : null;
      if (problem) return `${schema}: ${n.label}: ${problem}`;
      if (seen.has(name.toLowerCase())) return `${schema}: "${name}" is used twice at the same level. Each name must be different.`;
      seen.add(name.toLowerCase());
      const nested = walk(n.children);
      if (nested) return nested;
    }
    return null;
  };
  if (tree.length > 0 && tree.every((n) => ruleOf(rules, n.path)?.exclude)) return `${schema}: include at least one field.`;
  return walk(tree);
}

/** Checks the stored rules of every schema without their trees: names valid for the file type and no two renamed siblings alike. */
export function validateStoredFieldMappings(cfg: Record<string, string>, format: string): string | null {
  for (const [schema, rules] of Object.entries(readFieldMappings(cfg))) {
    const byParent = new Map<string, Set<string>>();
    for (const [path, rule] of Object.entries(rules)) {
      const name = rule?.name?.trim();
      if (!name || rule.exclude) continue;
      const problem = checkName(name, format);
      if (problem) return `${schema}: ${path}: ${problem}`;
      const parent = path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : '';
      const names = byParent.get(parent) ?? new Set<string>();
      if (names.has(name.toLowerCase())) return `${schema}: "${name}" is used twice at the same level. Each name must be different.`;
      names.add(name.toLowerCase());
      byParent.set(parent, names);
    }
  }
  return null;
}
