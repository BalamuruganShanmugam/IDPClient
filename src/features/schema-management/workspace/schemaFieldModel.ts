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
  array: 'Array',
  object: 'Object',
  table: 'Table',
};

export const EMPTY_FIELD_FORM = {
  name: '',
  displayName: '',
  type: 'string',
  required: false,
  description: '',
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
  return normalized;
}

export function fieldTypeOptions() {
  return FIELD_TYPES.map((value) => ({ value, label: FIELD_TYPE_LABELS[value] }));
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
