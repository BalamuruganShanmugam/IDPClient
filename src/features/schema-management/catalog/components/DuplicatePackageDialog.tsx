import { useEffect, useMemo, useRef, useState } from 'react';
import { ModalShell } from './ModalShell';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { duplicateSchemaPackage } from '../api/duplicatePackageApi';
import { listSchemaPackages } from '../api/schemaCatalogApi';
import type { PackageDuplicateRequest, PackageDuplicateResponse, SchemaPackageDto } from '../models';
import { getSchemaDisplayName } from '../schemaDisplay';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';

const labelStyle = { display: 'block', marginBottom: 6, fontWeight: 500 } as const;
const helpStyle = { margin: '4px 0 0', fontSize: 12, color: '#6b7280' } as const;
const fieldErrorStyle = { margin: '4px 0 0', fontSize: 12, color: '#b91c1c' } as const;

/** "<source> - Copy", then "<source> - Copy (2)", ... until the name is free. */
function defaultCopyName(sourceName: string, existingNames: string[]): string {
  const base = sourceName.trim().replace(/\s+-\s+Copy(?:\s+\(\d+\))?$/i, '');
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));
  let candidate = `${base} - Copy`;
  for (let n = 2; taken.has(candidate.toLowerCase()); n += 1) candidate = `${base} - Copy (${n})`;
  return candidate;
}

function existingNamesOf(packages: SchemaPackageDto[]): string[] {
  return packages.flatMap((item) => [item.packageName, getSchemaDisplayName(item)]);
}

export function DuplicatePackageDialog({ packageItem, onDuplicate, onOpenPackage, open: controlledOpen, onClose }: { packageItem: SchemaPackageDto; onDuplicate?: (request: PackageDuplicateRequest) => Promise<PackageDuplicateResponse>; onOpenPackage?: (workspaceRoute: string) => void; open?: boolean; onClose?: () => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = (value: boolean) => { if (controlled) { if (!value) onClose?.(); } else setInternalOpen(value); };

  const [existingPackages, setExistingPackages] = useState<SchemaPackageDto[]>([]);
  const [sourceId, setSourceId] = useState(packageItem.packageId);
  const [packageName, setPackageName] = useState(() => defaultCopyName(getSchemaDisplayName(packageItem), []));
  const nameEdited = useRef(false);
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ source?: string; name?: string }>({});
  const [failure, setFailure] = useState('');
  const [creating, setCreating] = useState(false);

  const policy = useMemo(() => getPackageGovernancePolicy(packageItem.permissions), [packageItem.permissions]);
  const duplicate = onDuplicate ?? duplicateSchemaPackage;

  const sources = useMemo(() => (existingPackages.some((item) => item.packageId === packageItem.packageId) ? existingPackages : [packageItem, ...existingPackages]), [existingPackages, packageItem]);
  const sourcePackage = sources.find((item) => item.packageId === sourceId) ?? null;
  const sourceOptions = useMemo(() => sources.map((item) => ({ text: getSchemaDisplayName(item), value: item.packageId })), [sources]);

  useEffect(() => {
    if (!open) return;
    document.getElementById('duplicate-package-name')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void listSchemaPackages({ search: '', source: 'All', status: 'All', page: 1, pageSize: 100, includeArchived: false })
      .then((response) => {
        if (cancelled) return;
        setExistingPackages(response.items);
        if (!nameEdited.current) setPackageName(defaultCopyName(getSchemaDisplayName(packageItem), existingNamesOf(response.items)));
      })
      .catch(() => { if (!cancelled) setExistingPackages([]); });
    return () => { cancelled = true; };
  }, [open]);

  function chooseSource(id: string) {
    setSourceId(id);
    setFieldErrors((prev) => ({ ...prev, source: undefined }));
    const source = sources.find((item) => item.packageId === id);
    if (source && !nameEdited.current) setPackageName(defaultCopyName(getSchemaDisplayName(source), existingNamesOf(existingPackages)));
  }

  function updatePackageName(value: string) {
    nameEdited.current = true;
    setPackageName(value);
    setFieldErrors((prev) => ({ ...prev, name: undefined }));
  }

  function validateRequest() {
    const errors: { source?: string; name?: string } = {};
    const trimmedName = packageName.trim();
    if (!sourcePackage) errors.source = 'Source Schema is required.';
    if (!trimmedName) errors.name = 'New Schema Name is required.';
    else if (trimmedName.length > 100) errors.name = 'New Schema Name must be 100 characters or fewer.';
    else if (existingNamesOf(existingPackages).some((name) => name.toLowerCase() === trimmedName.toLowerCase())) errors.name = 'New Schema Name must be unique.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function confirmDuplicate() {
    if (creating) return;
    setFailure('');
    if (!validateRequest() || !sourcePackage) return;
    setCreating(true);
    try {
      const response = await duplicate({ sourcePackage, packageName: packageName.trim(), description: description.trim() || undefined });
      setOpen(false);
      onOpenPackage?.(response.workspaceRoute);
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      setCreating(false);
    }
  }

  function handleCancel() {
    if (creating) return;
    setOpen(false);
  }

  const info: Array<[string, string]> = sourcePackage ? [
    ['Name', getSchemaDisplayName(sourcePackage)],
    ['Category', sourcePackage.category || sourcePackage.documentType || '—'],
    ['Business Area', sourcePackage.businessArea || '—'],
    ['Version', sourcePackage.schemaVersion || sourcePackage.packageVersion || '—'],
    ['Fields', String(sourcePackage.fieldCount ?? 0)],
    ['Rules', String(sourcePackage.ruleCount ?? 0)],
  ] : [];

  return <>
    {!controlled && <button type="button" onClick={() => setOpen(true)} disabled={!policy.isActionAllowed('duplicate')}>Duplicate</button>}
    {open && <ModalShell label="Duplicate Existing Schema" width="640px"><section>
      <h2>Duplicate Existing Schema</h2>
      <form onSubmit={(event) => { event.preventDefault(); }} noValidate>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
          <div>
            <label htmlFor="duplicate-source-package" style={labelStyle}>Source Schema *</label>
            <DropDownListComponent id="duplicate-source-package" dataSource={sourceOptions} fields={{ text: 'text', value: 'value' }} value={sourceId} placeholder="Select source schema" htmlAttributes={{ 'aria-label': 'Source Schema' }} change={(args: { value?: string | number | boolean | null }) => chooseSource(String(args.value ?? ''))} />
            <p style={helpStyle}>Select an existing schema to use as a template.</p>
            {fieldErrors.source && <p role="alert" style={fieldErrorStyle}>{fieldErrors.source}</p>}
          </div>

          {sourcePackage && (
            <section aria-label="Source Schema Information" style={{ padding: 12, background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 4 }}>
              <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, margin: 0 }}>
                {info.map(([label, value]) => (
                  <div key={label}><dt style={{ fontSize: 12, color: '#6b7280' }}>{label}</dt><dd style={{ margin: 0, fontWeight: 600 }}>{value}</dd></div>
                ))}
              </dl>
            </section>
          )}

          <div>
            <label htmlFor="duplicate-package-name" style={labelStyle}>New Schema Name *</label>
            <TextBoxComponent id="duplicate-package-name" name="packageName" value={packageName} htmlAttributes={{ 'aria-label': 'New Schema Name', maxLength: '100' }} input={(args: { value?: string }) => updatePackageName(args.value ?? '')} change={(args: { value?: string }) => updatePackageName(args.value ?? '')} />
            <p style={helpStyle}>Must be unique (maximum 100 characters).</p>
            {fieldErrors.name && <p role="alert" style={fieldErrorStyle}>{fieldErrors.name}</p>}
          </div>
          <div>
            <label htmlFor="duplicate-description" style={labelStyle}>Description</label>
            <TextBoxComponent id="duplicate-description" name="description" value={description} multiline htmlAttributes={{ 'aria-label': 'Description' }} input={(args: { value?: string }) => setDescription(args.value ?? '')} change={(args: { value?: string }) => setDescription(args.value ?? '')} />
            <p style={helpStyle}>Enter or update the copied schema's description.</p>
          </div>
        </div>

        <p role="note" style={{ marginTop: 16, padding: 12, backgroundColor: '#eff6ff', borderRadius: 4, border: '1px solid #bfdbfe', color: '#1e3a8a' }}>The duplicate is created as a separate schema with Inactive status.</p>
        {failure && <p role="alert" style={{ marginTop: 12, color: '#b91c1c' }}>{failure}</p>}

        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="e-btn e-outline" disabled={creating} onClick={(event) => { event.preventDefault(); handleCancel(); }}>Cancel</button>
          <button type="button" className="e-btn e-primary" disabled={creating} onClick={(event) => { event.preventDefault(); void confirmDuplicate(); }}>{creating ? 'Creating…' : 'Create Duplicate'}</button>
        </div>
      </form>
    </section></ModalShell>}
  </>;
}
