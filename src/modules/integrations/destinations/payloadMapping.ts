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
  if (next.format) clean.format = next.format;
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
    out[target] = mapValue(value, path, rule?.format, rules);
  }
  return out;
}

function mapValue(value: Json, path: string, format: string | undefined, rules: FieldRules): Json {
  if (Array.isArray(value)) return value.map((v) => mapValue(v, path, format, rules));
  if (value !== null && typeof value === 'object') return mapObject(value, path, rules);
  return value === null ? null : formatValue(String(value), format);
}

/* ---------- value formats (mirrors FieldFormatter on the server) ---------- */

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

function parseDate(text: string): Date | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(text.trim());
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], +(iso[4] ?? 0), +(iso[5] ?? 0), +(iso[6] ?? 0));
  const ms = Date.parse(text);
  return Number.isNaN(ms) ? null : new Date(ms);
}

function formatDate(d: Date, pattern: string): string {
  const parts: Record<string, string> = {
    yyyy: String(d.getFullYear()), yy: pad(d.getFullYear() % 100), MM: pad(d.getMonth() + 1), M: String(d.getMonth() + 1),
    dd: pad(d.getDate()), d: String(d.getDate()), HH: pad(d.getHours()), H: String(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()),
  };
  return pattern.replace(/yyyy|yy|MM|M|dd|d|HH|H|mm|ss/g, (t) => parts[t]);
}

export function formatValue(text: string, format?: string): string {
  if (!format) return text;
  const number = /^number:(\d+)$/i.exec(format);
  if (number) {
    const places = Number(number[1]);
    const cleaned = text.replace(/,/g, '').replace(/^[^\d+.-]+/, '').trim();
    if (places > 10 || cleaned === '' || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return text;
    const n = Number(cleaned);
    const factor = 10 ** places;
    const rounded = (Math.sign(n) * Math.round(Math.abs(n) * factor + Number.EPSILON)) / factor;
    return rounded.toFixed(places);
  }
  if (/^date:/i.test(format)) {
    const d = parseDate(text);
    return d ? formatDate(d, format.slice(5)) : text;
  }
  switch (format.toLowerCase()) {
    case 'upper': return text.toUpperCase();
    case 'lower': return text.toLowerCase();
    case 'trim': return text.trim();
    default: return text;
  }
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

const csvCell = (v: string) => `"${(v.length > 0 && '=+-@\t\r'.includes(v[0]) ? `'${v}` : v).replace(/"/g, '""')}"`;

export function renderPayload(format: string, payload: JsonObject, fileName = 'Document.xlsx'): string {
  if (format === 'XML') return `<?xml version="1.0" encoding="UTF-8"?>\n${xmlElement('Document', payload, '')}`;
  if (format === 'CSV') {
    const cells = flattenPayload(payload);
    return `${cells.map(([k]) => csvCell(k)).join(',')}\n${cells.map(([, v]) => csvCell(v)).join(',')}`;
  }
  if (format === 'Excel') {
    const rule = '-'.repeat(60);
    return `[Microsoft Excel OpenXML Workbook (.xlsx) Preview]\n${rule}\nWorkbook: ${fileName}\nSheet 1: "Document"\n  | Field | Value |\n${flattenPayload(payload).map(([k, v]) => `  | ${k} | ${v} |`).join('\n')}\n${rule}`;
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
