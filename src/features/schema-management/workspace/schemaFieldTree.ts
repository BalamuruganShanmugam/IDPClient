import type { SchemaFieldRecord } from '../api/schemaArtifactApi';

/**
 * Immutable edits on the nested field list of schema.json (FR-7D.1). A field is addressed by its path of indexes:
 * [2] is the third top-level field and [2, 0] is the first column of that table or first field of that group.
 * Every helper returns a new list and leaves untouched branches as the same objects, so React keys stay stable.
 */
export type FieldPath = number[];

// Row keys follow the field object, not its position, so deleting or moving a row never hands its inputs to another field.
const keys = new WeakMap<object, string>();
let keySeed = 0;

export function fieldKey(field: SchemaFieldRecord): string {
  let key = keys.get(field);
  if (!key) {
    keySeed += 1;
    key = `field-${keySeed}`;
    keys.set(field, key);
  }
  return key;
}

function carryKey(from: SchemaFieldRecord, to: SchemaFieldRecord): SchemaFieldRecord {
  keys.set(to, fieldKey(from));
  return to;
}

function childrenOf(field: SchemaFieldRecord | undefined): SchemaFieldRecord[] {
  return Array.isArray(field?.children) ? field!.children : [];
}

export function getField(fields: SchemaFieldRecord[], path: FieldPath): SchemaFieldRecord | undefined {
  let list = fields;
  let current: SchemaFieldRecord | undefined;
  for (const index of path) {
    current = list[index];
    if (!current) return undefined;
    list = childrenOf(current);
  }
  return current;
}

/** The siblings of the field at `path` (the top-level list for a top-level field). */
export function siblingsOf(fields: SchemaFieldRecord[], path: FieldPath): SchemaFieldRecord[] {
  return path.length <= 1 ? fields : childrenOf(getField(fields, path.slice(0, -1)));
}

/** Replaces the list that holds `parentPath`'s children (or the top-level list for an empty path). */
function mapList(fields: SchemaFieldRecord[], parentPath: FieldPath, change: (list: SchemaFieldRecord[]) => SchemaFieldRecord[]): SchemaFieldRecord[] {
  if (parentPath.length === 0) return change(fields);
  const [head, ...rest] = parentPath;
  return fields.map((field, index) => {
    if (index !== head) return field;
    return carryKey(field, { ...field, children: mapList(childrenOf(field), rest, change) });
  });
}

export function updateField(fields: SchemaFieldRecord[], path: FieldPath, change: (field: SchemaFieldRecord) => SchemaFieldRecord): SchemaFieldRecord[] {
  const index = path[path.length - 1];
  return mapList(fields, path.slice(0, -1), (list) => list.map((field, i) => (i === index ? carryKey(field, change(field)) : field)));
}

export function removeField(fields: SchemaFieldRecord[], path: FieldPath): SchemaFieldRecord[] {
  const index = path[path.length - 1];
  return mapList(fields, path.slice(0, -1), (list) => list.filter((_, i) => i !== index));
}

/** Appends `child` to the table or group at `parentPath`, or to the top level when `parentPath` is null. */
export function addField(fields: SchemaFieldRecord[], parentPath: FieldPath | null, child: SchemaFieldRecord): SchemaFieldRecord[] {
  return mapList(fields, parentPath ?? [], (list) => [...list, child]);
}

/** Moves a field up (-1) or down (+1) among its siblings; a move past either end leaves the list unchanged. */
export function moveField(fields: SchemaFieldRecord[], path: FieldPath, delta: -1 | 1): SchemaFieldRecord[] {
  const index = path[path.length - 1];
  const target = index + delta;
  if (target < 0 || target >= siblingsOf(fields, path).length) return fields;
  return mapList(fields, path.slice(0, -1), (list) => {
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
}

/** Dotted path of names, such as `LineItems.Quantity`, used in labels and messages. */
export function namePath(fields: SchemaFieldRecord[], path: FieldPath): string {
  const names: string[] = [];
  let list = fields;
  for (const index of path) {
    const field = list[index];
    if (!field) break;
    names.push(String(field.name ?? ''));
    list = childrenOf(field);
  }
  return names.join('.');
}
