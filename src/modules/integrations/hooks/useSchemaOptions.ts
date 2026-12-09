import { useEffect, useState } from 'react';
import { getSchemaPackage, listSchemaPackages } from '@/features/schema-management/catalog/api/schemaCatalogApi';
import { payloadTree, type PayloadNode } from '../destinations/payloadMapping';

export interface SchemaFieldOption { name: string; label: string; type?: string }
interface PackageRef { packageId: string; schemaName: string }

/**
 * A schema table exported to its own database table, as in ABBYY FlexiCapture database export (FR-7D.1): one row per table
 * row. `name` is the dotted schema path, such as `LineItems` or `Payment.Charges`; `columns` are the values each row holds.
 */
export interface ChildSource { name: string; label: string; kind: 'table'; columns: SchemaFieldOption[] }

type RawField = { name?: string; displayName?: string; type?: string; children?: RawField[] };

const labelOf = (f: RawField) => f.displayName || (f.name as string);

/** Splits a schema into the main table's fields and the tables that get their own table. */
export function splitSchemaFields(raw: RawField[]): { fields: SchemaFieldOption[]; childSources: ChildSource[] } {
  const fields: SchemaFieldOption[] = [];
  const childSources: ChildSource[] = [];
  const walk = (list: RawField[], prefix: string, top: boolean) => {
    for (const f of list) {
      if (!f.name) continue;
      const path = prefix ? `${prefix}.${f.name}` : f.name;
      const children = Array.isArray(f.children) ? f.children : [];
      if (f.type === 'table') {
        const columns = children.filter((c) => c.name && c.type !== 'table' && c.type !== 'object')
          .map((c) => ({ name: c.name as string, label: labelOf(c), type: c.type }));
        childSources.push({ name: path, label: labelOf(f), kind: 'table', columns });
      } else if (f.type === 'object') {
        // Tables inside a group get their own tables too.
        walk(children.filter((c) => c.type === 'table' || c.type === 'object'), path, false);
      } else if (top) {
        fields.push({ name: f.name, label: labelOf(f), type: f.type });
      }
    }
  };
  walk(raw, '', true);
  return { fields, childSources };
}

/**
 * Existing schema names for the destination dropdown, the main-table fields of the chosen one, its parts that get their own table,
 * and its full field tree (for REST and SFTP field mapping).
 */
export function useSchemaOptions(selected: string) {
  const [packages, setPackages] = useState<PackageRef[]>([]);
  const [fields, setFields] = useState<SchemaFieldOption[]>([]);
  const [childSources, setChildSources] = useState<ChildSource[]>([]);
  const [tree, setTree] = useState<PayloadNode[]>([]);
  // The schema the fields above belong to. Right after the schema changes they still belong to the previous one until it loads.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listSchemaPackages({ search: '', source: 'All', status: 'All', page: 1, pageSize: 100 })
      .then((r) => { if (live) setPackages(r.items.map((p) => ({ packageId: p.packageId, schemaName: p.schemaName }))); })
      .catch(() => { if (live) setPackages([]); });
    return () => { live = false; };
  }, []);

  const names = [...new Set(packages.map((p) => p.schemaName))].sort();
  // With nothing chosen yet the wizard shows the first schema, so its fields are loaded too.
  const current = selected || names[0] || '';
  const packageId = packages.find((p) => p.schemaName === current)?.packageId;
  useEffect(() => {
    let live = true;
    if (!packageId) { setFields([]); setChildSources([]); setTree([]); setLoadedFor(null); return () => { live = false; }; }
    getSchemaPackage(packageId)
      .then((pkg) => {
        const raw = ((pkg?.schema as { fields?: RawField[] } | undefined)?.fields ?? []);
        const split = splitSchemaFields(raw);
        if (live) { setFields(split.fields); setChildSources(split.childSources); setTree(payloadTree(raw)); setLoadedFor(current); }
      })
      .catch(() => { if (live) { setFields([]); setChildSources([]); setTree([]); setLoadedFor(current); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  /** False while the fields still belong to another schema: mapping screens must not save anything based on them. */
  const ready = !!current && loadedFor === current;
  return { names, fields, childSources, tree, ready };
}
