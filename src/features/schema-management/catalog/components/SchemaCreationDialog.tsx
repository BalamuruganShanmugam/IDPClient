import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ModalShell } from './ModalShell';
import { FormValidator } from '@syncfusion/ej2-inputs';
import { CheckBoxComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import type { CustomSchemaCreateRequest, SchemaPackageDto } from '../models';
import { createSchemaPackage } from '../api/schemaCreationApi';
import { listSchemaPackages } from '../api/schemaCatalogApi';
import { duplicateSchemaPackage } from '../api/duplicatePackageApi';
import type { SchemaApiError } from '../../api/schemaHttpClient';
import { getSchemaDisplayName, getSourceLabel, nextCopyName } from '../schemaDisplay';

type CreationMode = 'blank' | 'duplicate';

type CreateSchemaRequest = {
  name: string;
  description: string;
  category: string;
  businessArea: string;
  tags: string;
};

const CATEGORY_OPTIONS = ['Invoice', 'Purchase Order', 'Receipt', 'Identity', 'Tax', 'Other'];
const BUSINESS_AREA_OPTIONS = ['Finance', 'Procurement', 'Operations', 'Compliance', 'General'];

const EMPTY_REQUEST: CreateSchemaRequest = { name: '', description: '', category: '', businessArea: '', tags: '' };
type CopyOptions = { schema: boolean; classifier: boolean; mapping: boolean; validation: boolean; documentation: boolean; testAssets: boolean };
const DEFAULT_COPY_OPTIONS: CopyOptions = { schema: true, classifier: true, mapping: true, validation: true, documentation: true, testAssets: true };
const COPY_OPTION_LABELS: Array<[keyof CopyOptions, string]> = [['schema', 'Copy Schema'], ['classifier', 'Copy Classifier'], ['mapping', 'Copy Mapping'], ['validation', 'Copy Validation'], ['documentation', 'Copy Documentation'], ['testAssets', 'Copy Test Assets']];

const NAME_REGEX = /^[A-Za-z0-9 _-]{3,100}$/;

export function SchemaCreationDialog({ onLaunch, onCreated, open: controlledOpen, onClose }: { onLaunch: (workspaceRoute: string) => void; onCreated?: (schemaName: string) => void; open?: boolean; onClose?: () => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = (value: boolean) => { if (controlled) { if (!value) onClose?.(); } else setInternalOpen(value); };

  const [mode, setMode] = useState<CreationMode>('blank');
  const [request, setRequest] = useState<CreateSchemaRequest>(EMPTY_REQUEST);
  const [serverErrors, setServerErrors] = useState<{ fieldName?: string; message: string }[]>([]);
  const [existingPackages, setExistingPackages] = useState<SchemaPackageDto[]>([]);
  const [sourcePackageId, setSourcePackageId] = useState('');
  const [copyOptions, setCopyOptions] = useState<CopyOptions>(DEFAULT_COPY_OPTIONS);
  const [creating, setCreating] = useState(false);

  const formRef = useRef<HTMLFormElement | null>(null);
  const validatorRef = useRef<FormValidator | null>(null);
  const hasErrors = serverErrors.length > 0;
  const duplicateMode = mode === 'duplicate';
  const missingRequiredFields = !request.name.trim() || (duplicateMode ? !sourcePackageId : (!request.category.trim() || !request.businessArea.trim()));

  const tagsList = useMemo(() => (request.tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean), [request.tags]);
  const sourcePackage = useMemo(() => existingPackages.find((item) => item.packageId === sourcePackageId) ?? null, [existingPackages, sourcePackageId]);

  const packageOptions = useMemo(
    () => existingPackages.map((item) => ({ text: `${getSchemaDisplayName(item)} (${getSourceLabel(item.source)})`, value: item.packageId })),
    [existingPackages],
  );

  // Dialog lifecycle: every open starts from a clean slate and every close discards what was typed.
  const resetDialog = useCallback(() => {
    setMode('blank');
    setRequest(EMPTY_REQUEST);
    setServerErrors([]);
    setSourcePackageId('');
    setCopyOptions(DEFAULT_COPY_OPTIONS);
    setCreating(false);
  }, []);

  const initializeDialog = useCallback(() => {
    resetDialog();
    document.getElementById('schema-name')?.focus();
  }, [resetDialog]);

  const disposeDialogState = useCallback(() => {
    resetDialog();
    setExistingPackages([]);
    validatorRef.current = null;
  }, [resetDialog]);

  useEffect(() => {
    if (!open) return undefined;
    initializeDialog();
    return disposeDialogState;
  }, [open, initializeDialog, disposeDialogState]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    void listSchemaPackages({ search: '', source: 'All', status: 'All', page: 1, pageSize: 100, includeArchived: false })
      .then((response) => { if (!cancelled) setExistingPackages(response.items); })
      .catch(() => { if (!cancelled) setExistingPackages([]); });
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (!open || !formRef.current || validatorRef.current) return;
    validatorRef.current = new FormValidator(formRef.current, {
      rules: {
        name: {
          required: [true, 'Package Name is required'],
          minLength: [3, 'Package Name must be at least 3 characters'],
          maxLength: [100, 'Package Name must be 100 characters or fewer'],
          regex: [NAME_REGEX, 'Package Name can contain only letters, numbers, spaces, hyphen and underscore'],
        },
        description: { maxLength: [500, 'Description must be 500 characters or fewer'] },
      },
    });
  });

  // Picking a source suggests the next free "<name> Copy" / "Copy (n)" name; the user can still change it.
  function chooseSource(packageId: string, packages: SchemaPackageDto[] = existingPackages) {
    setSourcePackageId(packageId);
    const source = packages.find((item) => item.packageId === packageId);
    setRequest((prev) => ({ ...prev, name: source ? nextCopyName(getSchemaDisplayName(source), packages.map(getSchemaDisplayName)) : '' }));
  }

  // Duplicate mode defaults to the first package once the list is available.
  useEffect(() => {
    if (open && duplicateMode && !sourcePackageId && existingPackages.length > 0) chooseSource(existingPackages[0].packageId, existingPackages);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, duplicateMode, sourcePackageId, existingPackages]);

  function switchMode(next: CreationMode) {
    if (next === mode || creating) return;
    resetDialog();
    setMode(next);
  }

  function updateRequestField(field: keyof CreateSchemaRequest, value: string) {
    setRequest((prev) => ({ ...prev, [field]: value ?? '' }));
  }

  function validateForm(): boolean {
    const baseValid = validatorRef.current ? Boolean(validatorRef.current.validate()) : true;
    const errors: { fieldName?: string; message: string }[] = [];
    if (!duplicateMode && !(request.category ?? '').trim()) errors.push({ fieldName: 'category', message: 'Document Category is required.' });
    if (!duplicateMode && !(request.businessArea ?? '').trim()) errors.push({ fieldName: 'businessArea', message: 'Business Area is required.' });
    if (tagsList.length > 20) errors.push({ fieldName: 'tags', message: 'A maximum of 20 tags is allowed.' });

    const nameTaken = existingPackages.some((item) => [item.documentType, getSchemaDisplayName(item)].some((existing) => existing.toLowerCase() === request.name.trim().toLowerCase()));
    if (nameTaken) errors.push({ fieldName: 'name', message: 'Package Name must be unique.' });

    if (duplicateMode && !sourcePackageId) errors.push({ fieldName: 'sourcePackage', message: 'Source Package is required for duplicate mode.' });

    setServerErrors(errors);
    return baseValid && errors.length === 0;
  }

  async function createBlankSchema() {
    const documentTypeDescription = [request.category ?? '', request.businessArea ?? '', tagsList.join('|')].filter(Boolean).join(' / ');
    const apiRequest: CustomSchemaCreateRequest = {
      packageName: request.name.trim(),
      documentCategory: (request.category ?? '').trim(),
      businessArea: (request.businessArea ?? '').trim(),
      tags: tagsList,
      documentType: request.name.trim(),
      documentTypeDescription,
      packageDisplayName: request.name.trim(),
      description: request.description.trim(),
      systemType: '',
      template: '',
      source: 'Tenant Defined',
    };

    const response = await createSchemaPackage(apiRequest);
    setServerErrors(response.serverErrors ?? []);
    if (response.serverErrors?.length) return;
    // Stay on the catalog when the host handles creation itself; otherwise open the new package.
    if (onCreated) onCreated(apiRequest.packageName); else onLaunch(response.workspaceRoute);
  }

  async function createDuplicateSchema() {
    if (!sourcePackage) {
      setServerErrors([{ fieldName: 'sourcePackage', message: 'Select a source package.' }]);
      return;
    }
    const response = await duplicateSchemaPackage({ sourcePackage, packageName: request.name.trim() });
    onLaunch(response.workspaceRoute);
  }

  async function handleCreate() {
    if (creating) return;
    if (!validateForm()) return;
    setServerErrors([]);
    setCreating(true);
    try {
      if (!duplicateMode) {
        await createBlankSchema();
      } else {
        await createDuplicateSchema();
      }
    } catch (error) {
      const apiError = error as SchemaApiError;
      setServerErrors(apiError.fieldErrors?.length ? apiError.fieldErrors : [{ message: apiError.message }]);
    } finally {
      setCreating(false);
    }
  }

  function handleCancel() {
    if (creating) return;
    setOpen(false);
  }

  return <>
    {!controlled && <button type="button" onClick={() => setOpen(true)}>New Schema</button>}
    {open && (
      <ModalShell label="Create Schema Package" width="960px">
        <form ref={formRef} onSubmit={(e) => { e.preventDefault(); }}>
          <h2>Create Schema Package</h2>

          <div role="tablist" aria-label="Creation Modes" style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <button type="button" className={`e-btn ${mode === 'blank' ? 'e-primary' : 'e-outline'}`} onClick={(event) => { event.preventDefault(); switchMode('blank'); }}>Blank Schema</button>
            <button type="button" className={`e-btn ${mode === 'duplicate' ? 'e-primary' : 'e-outline'}`} onClick={(event) => { event.preventDefault(); switchMode('duplicate'); }}>Duplicate Existing Package</button>
          </div>

          {duplicateMode ? (
            <>
              <section aria-label="Source Package Selection" style={{ marginTop: 8 }}>
                <h3>1. Source Package</h3>
                <label htmlFor="source-package" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Source Package *</label>
                <DropDownListComponent id="source-package" dataSource={packageOptions} fields={{ text: 'text', value: 'value' }} value={sourcePackageId} placeholder="Select source package" htmlAttributes={{ 'aria-label': 'Source Package' }} change={(args: { value?: string | number | boolean | null }) => chooseSource(String(args.value ?? ''))} />
              </section>

              <section aria-label="Package Preview" style={{ marginTop: 16, padding: 12, background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 4 }}>
                <h3 style={{ marginTop: 0 }}>2. Package Preview</h3>
                {sourcePackage ? (
                  <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(5, auto)', gap: 16, margin: 0 }}>
                    <div><dt className="note">Name</dt><dd style={{ margin: 0, fontWeight: 600 }}>{getSchemaDisplayName(sourcePackage)}</dd></div>
                    <div><dt className="note">Source</dt><dd style={{ margin: 0 }}>{getSourceLabel(sourcePackage.source)}</dd></div>
                    <div><dt className="note">Version</dt><dd style={{ margin: 0 }}>{sourcePackage.schemaVersion}</dd></div>
                    <div><dt className="note">Fields</dt><dd style={{ margin: 0 }}>{sourcePackage.fieldCount ?? 0}</dd></div>
                    <div><dt className="note">Rules</dt><dd style={{ margin: 0 }}>{sourcePackage.ruleCount ?? 0}</dd></div>
                  </dl>
                ) : <p className="note" style={{ margin: 0 }}>Select a source package to preview it.</p>}
              </section>

              <fieldset aria-label="Copy Options" style={{ marginTop: 16, border: '1px solid #e5e7eb', borderRadius: 4, padding: 12 }}>
                <legend>3. Copy Options</legend>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  {COPY_OPTION_LABELS.map(([key, label]) => (
                    <CheckBoxComponent key={key} checked={copyOptions[key]} label={label} change={(args: { checked?: boolean }) => setCopyOptions((prev) => ({ ...prev, [key]: Boolean(args.checked) }))} />
                  ))}
                </div>
              </fieldset>

              <section aria-label="New Package Details" style={{ marginTop: 16 }}>
                <h3>4. New Package Details</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label htmlFor="schema-name" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Package Name *</label>
                    <TextBoxComponent id="schema-name" name="name" value={request.name} htmlAttributes={{ 'aria-label': 'Package Name', maxLength: '100' }} input={(args: { value?: string }) => updateRequestField('name', args.value ?? '')} change={(args: { value?: string }) => updateRequestField('name', args.value ?? '')} />
                  </div>
                  <div>
                    <label htmlFor="schema-description" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Description</label>
                    <TextBoxComponent id="schema-description" name="description" value={request.description} multiline htmlAttributes={{ 'aria-label': 'Description', maxLength: '500' }} input={(args: { value?: string }) => updateRequestField('description', args.value ?? '')} change={(args: { value?: string }) => updateRequestField('description', args.value ?? '')} />
                  </div>
                </div>
              </section>
            </>
          ) : (
          <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <label htmlFor="schema-name" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Package Name *</label>
              <TextBoxComponent id="schema-name" name="name" value={request.name} htmlAttributes={{ 'aria-label': 'Package Name', maxLength: '100' }} input={(args: { value?: string }) => updateRequestField('name', args.value ?? '')} change={(args: { value?: string }) => updateRequestField('name', args.value ?? '')} />
            </div>
            <div>
              <label htmlFor="schema-description" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Description</label>
              <TextBoxComponent id="schema-description" name="description" value={request.description} multiline htmlAttributes={{ 'aria-label': 'Description', maxLength: '500' }} input={(args: { value?: string }) => updateRequestField('description', args.value ?? '')} change={(args: { value?: string }) => updateRequestField('description', args.value ?? '')} />
            </div>
            <div>
              <label htmlFor="document-category" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Document Category *</label>
              <DropDownListComponent id="document-category" dataSource={CATEGORY_OPTIONS} value={request.category} placeholder="Select category" htmlAttributes={{ 'aria-label': 'Document Category' }} change={(args: { value?: string | number | boolean | null }) => setRequest((prev) => ({ ...prev, category: String(args.value ?? '') }))} />
            </div>
            <div>
              <label htmlFor="business-area" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Business Area *</label>
              <DropDownListComponent id="business-area" dataSource={BUSINESS_AREA_OPTIONS} value={request.businessArea} placeholder="Select business area" htmlAttributes={{ 'aria-label': 'Business Area' }} change={(args: { value?: string | number | boolean | null }) => setRequest((prev) => ({ ...prev, businessArea: String(args.value ?? '') }))} />
            </div>
            <div style={{ gridColumn: '1 / span 2' }}>
              <label htmlFor="tags" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>Tags</label>
              <TextBoxComponent id="tags" value={request.tags} htmlAttributes={{ 'aria-label': 'Tags', placeholder: 'tag1, tag2, tag3' }} input={(args: { value?: string }) => updateRequestField('tags', args.value ?? '')} change={(args: { value?: string }) => updateRequestField('tags', args.value ?? '')} />
              <p className="note" style={{ marginTop: 6 }}>Up to 20 tags (comma-separated).</p>
            </div>
          </div>
          </>
          )}

          <div style={{ marginTop: 16, padding: '12px', backgroundColor: '#f9fafb', borderRadius: '4px', border: '1px solid #e5e7eb' }}>
            <p style={{ margin: '0 0 8px 0', fontWeight: 500 }}>This will create:</p>
            <ul style={{ margin: '0 0 8px 16px', padding: 0, fontSize: '14px', color: '#6b7280' }}>
              <li style={{ listStyle: 'none', marginBottom: '4px' }}><span style={{ color: '#10b981' }}>✓</span> manifest.json</li>
              <li style={{ listStyle: 'none', marginBottom: '4px' }}><span style={{ color: '#10b981' }}>✓</span> schema.json</li>
              <li style={{ listStyle: 'none', marginBottom: '4px' }}><span style={{ color: '#10b981' }}>✓</span> classifier.json</li>
              <li style={{ listStyle: 'none', marginBottom: '4px' }}><span style={{ color: '#10b981' }}>✓</span> mapping.json</li>
              <li style={{ listStyle: 'none', marginBottom: '4px' }}><span style={{ color: '#10b981' }}>✓</span> validation.json</li>
              <li style={{ listStyle: 'none', marginBottom: '4px' }}><span style={{ color: '#10b981' }}>✓</span> readme.md</li>
              <li style={{ listStyle: 'none', marginBottom: '4px' }}><span style={{ color: '#10b981' }}>✓</span> test-assets</li>
            </ul>
          </div>

          {hasErrors && (
            <div role="alert" style={{ marginTop: '16px', padding: '12px', backgroundColor: '#fee2e2', borderRadius: '4px', border: '1px solid #fecaca' }}>
              {serverErrors.map((error, index) => (
                <p key={`${error.fieldName ?? 'err'}-${index}`} style={{ margin: '0 0 4px 0', color: '#b91c1c' }}>{error.message}</p>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginTop: '24px' }}>
            <p className="note" style={{ margin: 0 }}>{missingRequiredFields ? 'Complete required fields to enable Create Schema.' : ''}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button type="button" className="e-btn e-outline" disabled={creating} onClick={(event) => { event.preventDefault(); handleCancel(); }}>Cancel</button>
              <button type="button" className="e-btn e-primary" disabled={creating || missingRequiredFields} onClick={(event) => { event.preventDefault(); void handleCreate(); }}>{creating ? 'Creating…' : 'Create Schema'}</button>
            </div>
          </div>
        </form>
      </ModalShell>
    )}
  </>;
}
