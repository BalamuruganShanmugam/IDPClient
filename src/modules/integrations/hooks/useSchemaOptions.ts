import { useEffect, useState } from 'react';
import { getSchemaPackage, listSchemaPackages } from '@/features/schema-management/catalog/api/schemaCatalogApi';

export interface SchemaFieldOption { name: string; label: string }
interface PackageRef { packageId: string; schemaName: string }

/** Existing schema names for the destination dropdown, and the scalar fields of the chosen one. */
export function useSchemaOptions(selected: string) {
  const [packages, setPackages] = useState<PackageRef[]>([]);
  const [fields, setFields] = useState<SchemaFieldOption[]>([]);

  useEffect(() => {
    let live = true;
    listSchemaPackages({ search: '', source: 'All', status: 'All', page: 1, pageSize: 100 })
      .then((r) => { if (live) setPackages(r.items.map((p) => ({ packageId: p.packageId, schemaName: p.schemaName }))); })
      .catch(() => { if (live) setPackages([]); });
    return () => { live = false; };
  }, []);

  const packageId = packages.find((p) => p.schemaName === selected)?.packageId;
  useEffect(() => {
    let live = true;
    if (!packageId) { setFields([]); return () => { live = false; }; }
    getSchemaPackage(packageId)
      .then((pkg) => {
        const raw = ((pkg?.schema as { fields?: { name?: string; displayName?: string; type?: string }[] } | undefined)?.fields ?? []);
        const list = raw.filter((f) => f.name && f.type !== 'table' && f.type !== 'array').map((f) => ({ name: f.name as string, label: f.displayName || (f.name as string) }));
        if (live) setFields(list);
      })
      .catch(() => { if (live) setFields([]); });
    return () => { live = false; };
  }, [packageId]);

  const names = [...new Set(packages.map((p) => p.schemaName))].sort();
  return { names, fields };
}
