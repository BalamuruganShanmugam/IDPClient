import type { SchemaFieldRecord } from '../api/schemaArtifactApi';
import { generateDisplayName } from './fieldDefaults';

export const FIELD_TYPES = ['string', 'number', 'currency', 'date', 'boolean', 'address', 'array', 'object', 'table'] as const;
const LEGACY_FIELD_TYPE_MAP: Record<string, (typeof FIELD_TYPES)[number]> = {
  integer: 'number',
  decimal: 'number',
  money: 'currency',
  enum: 'string',
};
export const FIELD_TYPE_LABELS: Record<(typeof FIELD_TYPES)[number], string> = {
  string: 'String',
  number: 'Number',
  currency: 'Currency',
  date: 'Date',
  boolean: 'Boolean',
  address: 'Address',
  array: 'Array (legacy)',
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
/** Simple types offered for new fields. `array` is legacy: "Allow multiple items" on a simple field replaces it. */
export const SIMPLE_TYPES: readonly FieldType[] = ['string', 'number', 'currency', 'date', 'boolean', 'address'];
/** ABBYY Vantage: at most 3 levels, counting the top level and table columns. */
export const MAX_DEPTH = 3;

export function isContainerType(type: unknown): boolean {
  return CONTAINER_TYPES.includes(normalizeFieldType(type));
}

/** Whether "Allow multiple items" applies. Not on a table (its rows repeat) and not on a column (one value per cell). */
export function canAllowMultipleItems(type: unknown, context: FieldContext): boolean {
  return context !== 'column' && normalizeFieldType(type) !== 'table';
}

export type ChildFormRow = { name: string; type: string; required: boolean };

export const EMPTY_FIELD_FORM: {
  name: string;
  displayName: string;
  type: string;
  required: boolean;
  description: string;
  multipleItems: boolean;
  children: ChildFormRow[];
  childrenEdited: boolean;
} = {
  name: '',
  displayName: '',
  type: 'string',
  required: false,
  description: '',
  multipleItems: false,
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

export function toDescription(value: string): string {
  return value.trim();
}

export function toHint(field: SchemaFieldRecord): string {
  return typeof field.description === 'string' ? field.description : String(field.hint ?? '');
}

export function normalizeField(field: SchemaFieldRecord): SchemaFieldRecord {
  const normalizedType = normalizeFieldType(field.type);
  const description = toHint(field);
  const normalized: SchemaFieldRecord = {
    ...field,
    type: normalizedType,
    hint: description,
    description,
  };
  const existingDisplayName = typeof field.displayName === 'string' ? field.displayName.trim() : '';
  if (!existingDisplayName && typeof field.name === 'string' && field.name.trim()) normalized.displayName = generateDisplayName(field.name);
  if (normalizedType !== 'string') {
    delete normalized.allowedValues;
  }
  if (isContainerType(normalizedType)) {
    const columns = normalizedType === 'table';
    normalized.children = (Array.isArray(field.children) ? field.children : []).map((child) => {
      const next = normalizeField(child);
      // ABBYY: a column has every field property except "Allow multiple items".
      if (columns && next.multipleItems) next.multipleItems = false;
      return next;
    });
    if (columns && normalized.multipleItems) normalized.multipleItems = false;
  } else {
    delete normalized.children;
  }
  return normalized;
}

/** Type choices for a field in the given place. A field that already uses `array` keeps it selectable so it is not silently changed. */
export function fieldTypeOptions(context: FieldContext = 'top', current?: unknown) {
  const allowed: FieldType[] = context === 'column' ? [...SIMPLE_TYPES] : [...SIMPLE_TYPES, 'table', 'object'];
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
      { name: 'Amount', type: 'currency', required: true },
      { name: 'Balance', type: 'currency', required: false },
    ];
  }
  if (/items$/i.test(fieldName.trim())) {
    return [
      { name: 'Description', type: 'string', required: true },
      { name: 'Quantity', type: 'number', required: false },
      { name: 'UnitPrice', type: 'currency', required: false },
      { name: 'Amount', type: 'currency', required: true },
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
    description: '',
    hint: '',
    pattern: '',
    allowedValues: [],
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
        if (isContainerType(type) || type === 'array') errors.push(`Column ${path} must be a simple field. Tables and groups cannot be table columns.`);
        if (field.multipleItems) errors.push(`Column ${path} cannot allow multiple items.`);
      }
      if (type === 'table' && children.length === 0) errors.push(`Table ${path} needs at least one column.`);
      if (type === 'table' && field.multipleItems) errors.push(`Table ${path} cannot allow multiple items. Its rows already repeat.`);
      if (type === 'object' && children.length === 0) errors.push(`Group ${path} needs at least one field.`);
      // ABBYY: a repeating group inside another group cannot hold tables, repeating groups or multiple-items fields.
      if (type === 'object' && field.multipleItems && depth >= 2) {
        children.filter((c) => normalizeFieldType(c.type) === 'table' || normalizeFieldType(c.type) === 'array' || c.multipleItems)
          .forEach((c) => errors.push(`${path}.${c.name}: a repeating group inside another group cannot hold tables, repeating groups or multiple-items fields.`));
      }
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
