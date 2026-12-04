import type { SchemaFieldRecord } from '../api/schemaArtifactApi';
import { normalizeFieldType } from './schemaFieldModel';

/**
 * A schema field addressed by its dotted path (FR-7D.6), as ABBYY rules and mappings address nested fields:
 * `LineItems.Amount` for a table column, `Payment.Iban` for a group member. `displayName` shows the parents, such as
 * "Line Items › Amount". `tableColumn` marks a table column.
 */
export type PathField = { name: string; displayName: string; type?: string; required?: boolean; tableColumn?: boolean };

const labelOf = (f: SchemaFieldRecord) => (typeof f.displayName === 'string' && f.displayName.trim()) || String(f.name ?? '');
const childrenOf = (f: SchemaFieldRecord) => (Array.isArray(f.children) ? f.children : []);

/** Every field a validation rule can target: simple fields at any depth, table columns, and group members. */
export function validationFields(fields: SchemaFieldRecord[]): PathField[] {
  const out: PathField[] = [];
  const walk = (list: SchemaFieldRecord[], path: string, label: string) => {
    for (const f of list) {
      const name = String(f.name ?? '').trim();
      if (!name) continue;
      const p = path ? `${path}.${name}` : name;
      const l = label ? `${label} › ${labelOf(f)}` : labelOf(f);
      const type = normalizeFieldType(f.type);
      if (type === 'table') {
        childrenOf(f).forEach((c) => {
          const cn = String(c.name ?? '').trim();
          if (cn) out.push({ name: `${p}.${cn}`, displayName: `${l} › ${labelOf(c)}`, type: normalizeFieldType(c.type), required: c.required === true, tableColumn: true });
        });
      } else if (type === 'object') {
        walk(childrenOf(f), p, l);
      } else {
        out.push({ name: p, displayName: l, type, required: f.required === true });
      }
    }
  };
  walk(fields, '', '');
  return out;
}

/** Fields an export mapping can name, in the server's order: every top-level field, then members of groups by path. */
export function mappingFields(fields: SchemaFieldRecord[]): PathField[] {
  const out: PathField[] = [];
  const members = (list: SchemaFieldRecord[], path: string, label: string) => {
    for (const f of list) {
      const name = String(f.name ?? '').trim();
      if (!name) continue;
      const p = `${path}.${name}`;
      const l = `${label} › ${labelOf(f)}`;
      out.push({ name: p, displayName: l, type: normalizeFieldType(f.type), required: f.required === true });
      if (normalizeFieldType(f.type) === 'object') members(childrenOf(f), p, l);
    }
  };
  for (const f of fields) {
    const name = String(f.name ?? '').trim();
    if (!name) continue;
    out.push({ name, displayName: labelOf(f), type: normalizeFieldType(f.type), required: f.required === true });
    if (normalizeFieldType(f.type) === 'object') members(childrenOf(f), name, labelOf(f));
  }
  return out;
}

/** Single-value number fields a column total can be compared with (outside tables). */
export function totalFieldCandidates(fields: PathField[]): PathField[] {
  return fields.filter((f) => !f.tableColumn && f.type === 'number');
}
