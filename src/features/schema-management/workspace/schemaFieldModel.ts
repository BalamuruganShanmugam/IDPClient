import type { SchemaFieldRecord } from '../api/schemaArtifactApi';
import { generateDisplayName } from './fieldDefaults';

export const FIELD_TYPES = ['string', 'number', 'date', 'boolean', 'object', 'table'] as const;
const LEGACY_FIELD_TYPE_MAP: Record<string, (typeof FIELD_TYPES)[number]> = {
  integer: 'number',
  decimal: 'number',
  money: 'number',
  currency: 'number',
  address: 'string',
  array: 'string',
  enum: 'string',
};
export const FIELD_TYPE_LABELS: Record<(typeof FIELD_TYPES)[number], string> = {
  string: 'String',
  number: 'Number',
  date: 'Date',
  boolean: 'Boolean',
  object: 'Group',
  table: 'Table',
};

export type FieldType = (typeof FIELD_TYPES)[number];

/**
 * Where a field sits decides what it may be (FR-7D.1, ABBYY Vantage model): a table column is always a simple field,
 * while top-level fields and group members can also be tables or groups.
 */
export type FieldContext = 'top' | 'group' | 'column';

/** Types that hold other fields: a table holds columns, a group (`object`) holds fields, tables and groups. */
export const CONTAINER_TYPES: readonly FieldType[] = ['table', 'object'];
/** Simple types offered for new fields. `array`, `currency` and `address` are legacy and load as string, number and string. */
export const SIMPLE_TYPES: readonly FieldType[] = ['string', 'number', 'date', 'boolean'];
/** ABBYY Vantage: at most 3 levels, counting the top level and table columns. */
export const MAX_DEPTH = 3;

export function isContainerType(type: unknown): boolean {
  return CONTAINER_TYPES.includes(normalizeFieldType(type));
}

/** One column of a new table (or field of a new group) in the Add Field dialog. Aliases and the confidence threshold are optional, as on any field. */
export type ChildFormRow = { name: string; type: string; required: boolean; keywords?: string[]; confidenceThreshold?: number };

export const EMPTY_FIELD_FORM: {
  name: string;
  displayName: string;
  type: string;
  required: boolean;
  keywords: string[];
  confidenceThreshold?: number;
  /** Personal or bank data: masked before text is sent to AI when masking is on. */
  sensitive: boolean;
  children: ChildFormRow[];
  childrenEdited: boolean;
} = {
  name: '',
  displayName: '',
  type: 'string',
  required: false,
  keywords: [],
  confidenceThreshold: undefined,
  sensitive: false,
  children: [],
  childrenEdited: false,
};

export type FieldFormState = typeof EMPTY_FIELD_FORM;
export type SchemaFieldRow = SchemaFieldRecord & { __rowId: string };

export function normalizeFieldType(type: unknown): (typeof FIELD_TYPES)[number] {
  const normalized = String(type ?? '').toLowerCase();
  if (FIELD_TYPES.includes(normalized as (typeof FIELD_TYPES)[number])) {
    return normalized as (typeof FIELD_TYPES)[number];
  }
  return LEGACY_FIELD_TYPE_MAP[normalized] ?? 'string';
}

export function isValidFieldName(value: string): boolean {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(value.trim());
}

/** Splits comma-separated text into trimmed keywords, dropping blanks and repeats (ignoring case). */
export function parseKeywords(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    for (const part of value.split(',')) {
      const keyword = part.trim();
      if (keyword && !seen.has(keyword.toLowerCase())) {
        seen.add(keyword.toLowerCase());
        out.push(keyword);
      }
    }
  }
  return out;
}

/** The field's keywords. A schema saved with the old single description or hint text is read as keywords. */
export function toKeywords(field: SchemaFieldRecord): string[] {
  if (Array.isArray(field.keywords)) return parseKeywords(field.keywords.filter((k): k is string => typeof k === 'string'));
  return parseKeywords([typeof field.description === 'string' ? field.description : String(field.hint ?? '')]);
}

export function normalizeField(field: SchemaFieldRecord): SchemaFieldRecord {
  const normalizedType = normalizeFieldType(field.type);
  const { hint: _hint, description: _description, multipleItems: _multipleItems, pattern: _pattern, allowedValues: _allowedValues, ...withoutLegacy } = field;
  const normalized: SchemaFieldRecord = {
    ...withoutLegacy,
    type: normalizedType,
    keywords: toKeywords(field),
  };
  // A field without its own threshold uses the review default (tenant setting). Never fill one in: saving would otherwise change
  // the field's threshold, and so what goes to review, although the user did not touch it.
  if (typeof field.confidenceThreshold === 'number') normalized.confidenceThreshold = field.confidenceThreshold;
  else delete normalized.confidenceThreshold;
  // Saved only when true, like the server, so a schema that never used it stays the same.
  if (field.sensitive === true && !isContainerType(normalizedType)) normalized.sensitive = true;
  else delete normalized.sensitive;
  const existingDisplayName = typeof field.displayName === 'string' ? field.displayName.trim() : '';
  if (!existingDisplayName && typeof field.name === 'string' && field.name.trim()) normalized.displayName = generateDisplayName(field.name);
  if (isContainerType(normalizedType)) {
    normalized.children = (Array.isArray(field.children) ? field.children : []).map((child) => normalizeField(child));
  } else {
    delete normalized.children;
  }
  return normalized;
}

/** Type choices for a field in the given place. A saved legacy `array` field opens as String. */
export function fieldTypeOptions(context: FieldContext = 'top', current?: unknown) {
  const allowed: FieldType[] = context === 'column' ? [...SIMPLE_TYPES] : [...SIMPLE_TYPES, 'table'];
  const currentType = current === undefined ? undefined : normalizeFieldType(current);
  if (currentType && !allowed.includes(currentType)) allowed.push(currentType);
  return allowed.map((value) => ({ value, label: FIELD_TYPE_LABELS[value] }));
}

/**
 * Starting columns for a new table, like ABBYY's new 1x1 table but useful for the usual cases: line items and
 * transactions get their typical columns, any other table gets one column to rename.
 */
export function defaultChildrenFor(type: unknown, fieldName: string): ChildFormRow[] {
  const normalized = normalizeFieldType(type);
  if (normalized === 'object') return [{ name: 'Value', type: 'string', required: false }];
  if (normalized !== 'table') return [];
  if (/(transactions|entries)$/i.test(fieldName.trim())) {
    return [
      { name: 'Date', type: 'date', required: true },
      { name: 'Description', type: 'string', required: false },
      { name: 'Amount', type: 'number', required: true },
      { name: 'Balance', type: 'number', required: false },
    ];
  }
  if (/items$/i.test(fieldName.trim())) {
    return [
      { name: 'Description', type: 'string', required: true },
      { name: 'Quantity', type: 'number', required: false },
      { name: 'UnitPrice', type: 'number', required: false },
      { name: 'Amount', type: 'number', required: true },
    ];
  }
  return [{ name: 'Column1', type: 'string', required: false }];
}

/** Builds stored child fields from the dialog rows. */
export function childFieldsFromForm(rows: ChildFormRow[]): SchemaFieldRecord[] {
  return rows.map((row, index) => normalizeField({
    name: row.name.trim(),
    type: row.type,
    required: row.required,
    keywords: row.keywords ?? [],
    ...(typeof row.confidenceThreshold === 'number' ? { confidenceThreshold: row.confidenceThreshold } : {}),
    displayOrder: index + 1,
  }));
}

/** Renumbers display order by position at every level, so the order on screen is the saved order and orders never collide. */
export function withDisplayOrder(fields: SchemaFieldRecord[]): SchemaFieldRecord[] {
  return fields.map((field, index) => {
    const next: SchemaFieldRecord = { ...field, displayOrder: index + 1 };
    if (Array.isArray(field.children)) next.children = withDisplayOrder(field.children);
    return next;
  });
}

const NAME_MESSAGE = 'Field names must start with a letter or underscore and use only letters, numbers, and underscores.';

/**
 * Client copy of the server's structure rules (FR-7D.1), checked before save so the person sees the problem at once.
 * The server stays the authority and repeats every check.
 */
export function validateSchemaFields(fields: SchemaFieldRecord[]): string[] {
  const errors: string[] = [];
  const visit = (list: SchemaFieldRecord[], parentPath: string | null, parentType: FieldType | null, depth: number) => {
    const seen = new Set<string>();
    list.forEach((field) => {
      const name = String(field.name ?? '').trim();
      const path = parentPath ? `${parentPath}.${name || '(unnamed)'}` : name || '(unnamed)';
      if (!name) { errors.push(parentPath ? `Every column and field in ${parentPath} needs a name.` : 'Every field needs a name.'); return; }
      if (!isValidFieldName(name)) errors.push(parentPath ? `${path}: ${NAME_MESSAGE}` : NAME_MESSAGE);
      const key = name.toLowerCase();
      if (seen.has(key)) errors.push(parentPath ? `${parentPath} has two fields named ${name}. Names must be unique within a table or group.` : 'Field names must be unique.');
      seen.add(key);
      if (!hasSupportedFieldType(field.type)) { errors.push(parentPath ? `${path} must use a supported field type.` : 'Every field must use a supported field type.'); return; }
      const type = normalizeFieldType(field.type);
      const children = Array.isArray(field.children) ? field.children : [];
      if (depth > MAX_DEPTH) { errors.push(`${path} is nested too deeply. At most ${MAX_DEPTH} levels are allowed.`); return; }
      if (parentType === 'table') {
        if (isContainerType(type)) errors.push(`Column ${path} must be a simple field. Tables and groups cannot be table columns.`);
      }
      if (type === 'table' && children.length === 0) errors.push(`Table ${path} needs at least one column.`);
      if (type === 'object' && children.length === 0) errors.push(`Group ${path} needs at least one field.`);
      if (isContainerType(type)) visit(children, path, type, depth + 1);
    });
  };
  visit(fields, null, null, 1);
  return [...new Set(errors)];
}

export function hasSupportedFieldType(type: unknown): boolean {
  return FIELD_TYPES.includes(String(type ?? '').toLowerCase() as (typeof FIELD_TYPES)[number]) || Boolean(LEGACY_FIELD_TYPE_MAP[String(type ?? '').toLowerCase()]);
}

export function defaultFieldName(existingFields: SchemaFieldRecord[]): string {
  const base = 'newField';
  if (!existingFields.some((field) => field.name === base)) return base;
  let suffix = 2;
  while (existingFields.some((field) => field.name === `${base}${suffix}`)) suffix += 1;
  return `${base}${suffix}`;
}

/**
 * A confidence threshold typed into a field: empty means the review default (undefined); otherwise a whole number from 50 to 100.
 * Returns null for text that is not a number, so the input keeps its last valid value.
 */
export function parseConfidenceThreshold(raw: string): number | undefined | null {
  const text = raw.trim();
  if (!text) return undefined;
  const n = Number(text);
  return Number.isNaN(n) ? null : Math.min(100, Math.max(50, Math.round(n)));
}
