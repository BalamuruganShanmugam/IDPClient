import { useEffect, useMemo, useRef, useState } from 'react';
import { ModalShell } from './ModalShell';
import { FormValidator } from '@syncfusion/ej2-inputs';
import { CheckBoxComponent } from '@syncfusion/ej2-react-buttons';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { duplicateSchemaPackage } from '../api/duplicatePackageApi';
import { listSchemaPackages } from '../api/schemaCatalogApi';
import type { PackageDuplicateRequest, PackageDuplicateResponse, SchemaPackageDto } from '../models';
import { nextCopyName } from '../schemaDisplay';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';

const NAME_REGEX = /^[A-Za-z0-9 _()-]{3,100}$/;

export function DuplicatePackageDialog({ packageItem, onDuplicate, onOpenPackage, open: controlledOpen, onClose }: { packageItem: SchemaPackageDto; onDuplicate?: (request: PackageDuplicateRequest) => Promise<PackageDuplicateResponse>; onOpenPackage?: (workspaceRoute: string) => void; open?: boolean; onClose?: () => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = (value: boolean) => { if (controlled) { if (!value) onClose?.(); } else setInternalOpen(value); };

  const [packageName, setPackageName] = useState(() => nextCopyName(packageItem.packageName, []));
  const nameEdited = useRef(false);
  const [description, setDescription] = useState('');
  const [copySchema, setCopySchema] = useState(true);
  const [copyClassifier, setCopyClassifier] = useState(true);
  const [copyMapping, setCopyMapping] = useState(true);
  const [copyValidation, setCopyValidation] = useState(true);
  const [copyDocumentation, setCopyDocumentation] = useState(true);
  const [copyTestAssets, setCopyTestAssets] = useState(true);
  const [existingPackages, setExistingPackages] = useState<SchemaPackageDto[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [failure, setFailure] = useState('');
  const [creating, setCreating] = useState(false);

  const formRef = useRef<HTMLFormElement | null>(null);
  const validatorRef = useRef<FormValidator | null>(null);

  const policy = useMemo(() => getPackageGovernancePolicy(packageItem.permissions), [packageItem.permissions]);
  const duplicate = onDuplicate ?? duplicateSchemaPackage;
  const guidance = packageItem.source === 'System'
    ? 'Recommended Path: Duplicate this System Package and customize the Tenant Defined copy.'
    : 'Governance Guidance: Duplicating this package creates a Tenant Defined package copy.';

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
        if (!nameEdited.current) setPackageName(nextCopyName(packageItem.packageName, response.items.map((item) => item.packageName)));
      })
      .catch(() => {
        if (cancelled) return;
        setExistingPackages([]);
      });
    return () => { cancelled = true; };
  }, [open]);

  function ensureValidator() {
    if (!formRef.current || validatorRef.current) return;
    validatorRef.current = new FormValidator(formRef.current, {
      rules: {
        packageName: {
          required: [true, 'Package Name is required'],
          minLength: [3, 'Package Name must be at least 3 characters'],
          maxLength: [100, 'Package Name must be 100 characters or fewer'],
          regex: [NAME_REGEX, 'Package Name can contain only letters, numbers, spaces, hyphen, underscore and parentheses'],
        },
        description: {
          maxLength: [500, 'Description must be 500 characters or fewer'],
        },
      },
    });
  }

  function updatePackageName(value: string) {
    nameEdited.current = true;
    setPackageName(value);
  }

  function updateDescription(value: string) {
    setDescription(value);
  }

  function validateRequest() {
    ensureValidator();
    const formValid = validatorRef.current ? Boolean(validatorRef.current.validate()) : true;
    const validationErrors: string[] = [];
    const trimmedName = packageName.trim();
    const nameTaken = existingPackages.some((item) => item.packageName.toLowerCase() === trimmedName.toLowerCase());
    if (nameTaken) validationErrors.push('Package Name must be unique.');
    if (!copySchema && !copyClassifier && !copyMapping && !copyValidation && !copyDocumentation && !copyTestAssets) {
      validationErrors.push('Select at least one artifact to copy.');
    }
    setErrors(validationErrors);
    return formValid && validationErrors.length === 0;
  }

  async function confirmDuplicate() {
    if (creating) return;
    setFailure('');
    if (!validateRequest()) return;
    setCreating(true);
    try {
      const response = await duplicate({ sourcePackage: packageItem, packageName: packageName.trim() });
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

  return <>
    {!controlled && <button type="button" onClick={() => setOpen(true)} disabled={!policy.isActionAllowed('duplicate')}>Duplicate</button>}
    {open && <ModalShell label="Duplicate Package Dialog" width="720px"><section>
      <h2>Duplicate Package</h2>
      <p>{guidance}</p>
      <form ref={formRef} onSubmit={(event) => { event.preventDefault(); }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div>
            <label htmlFor="duplicate-source-package" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Source Package</label>
            <TextBoxComponent id="duplicate-source-package" value={packageItem.packageName} readonly htmlAttributes={{ 'aria-label': 'Source Package' }} />
          </div>
          <div>
            <label htmlFor="duplicate-package-name" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Package Name *</label>
            <TextBoxComponent id="duplicate-package-name" name="packageName" value={packageName} htmlAttributes={{ 'aria-label': 'Package Name', maxLength: '100' }} input={(args: { value?: string }) => updatePackageName(args.value ?? '')} change={(args: { value?: string }) => updatePackageName(args.value ?? '')} />
          </div>
          <div style={{ gridColumn: '1 / span 2' }}>
            <label htmlFor="duplicate-description" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Description</label>
            <TextBoxComponent id="duplicate-description" name="description" value={description} multiline htmlAttributes={{ 'aria-label': 'Description', maxLength: '500' }} input={(args: { value?: string }) => updateDescription(args.value ?? '')} change={(args: { value?: string }) => updateDescription(args.value ?? '')} />
          </div>
        </div>

        <fieldset style={{ marginTop: 16, border: '1px solid #e5e7eb', borderRadius: 4, padding: 12 }}>
          <legend>Artifacts to Copy</legend>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <CheckBoxComponent checked={copySchema} label="Copy Schema" change={(args: { checked?: boolean }) => setCopySchema(Boolean(args.checked))} />
            <CheckBoxComponent checked={copyClassifier} label="Copy Classifier" change={(args: { checked?: boolean }) => setCopyClassifier(Boolean(args.checked))} />
            <CheckBoxComponent checked={copyMapping} label="Copy Mapping" change={(args: { checked?: boolean }) => setCopyMapping(Boolean(args.checked))} />
            <CheckBoxComponent checked={copyValidation} label="Copy Validation" change={(args: { checked?: boolean }) => setCopyValidation(Boolean(args.checked))} />
            <CheckBoxComponent checked={copyDocumentation} label="Copy Documentation" change={(args: { checked?: boolean }) => setCopyDocumentation(Boolean(args.checked))} />
            <CheckBoxComponent checked={copyTestAssets} label="Copy Test Assets" change={(args: { checked?: boolean }) => setCopyTestAssets(Boolean(args.checked))} />
          </div>
        </fieldset>

        {errors.length > 0 && <div role="alert" style={{ marginTop: 12 }}>{errors.map((error) => <p key={error}>{error}</p>)}</div>}
        {failure && <p role="alert" style={{ marginTop: 12 }}>{failure}</p>}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="e-btn e-outline" disabled={creating} onClick={(event) => { event.preventDefault(); handleCancel(); }}>Cancel</button>
          <button type="button" className="e-btn e-primary" disabled={creating} onClick={(event) => { event.preventDefault(); void confirmDuplicate(); }}>{creating ? 'Duplicating…' : 'Confirm Duplicate'}</button>
        </div>
      </form>
    </section></ModalShell>}
  </>;
}
