import { useCallback, useEffect, useState } from 'react';
import { ModalShell } from './ModalShell';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import type { CustomSchemaCreateRequest, SchemaPackageDto } from '../models';
import { createSchemaPackage } from '../api/schemaCreationApi';
import { listSchemaPackages } from '../api/schemaCatalogApi';
import type { SchemaApiError } from '../../api/schemaHttpClient';
import { getSchemaDisplayName } from '../schemaDisplay';

type CreateSchemaRequest = {
  name: string;
  description: string;
  category: string;
  businessArea: string;
};

const CATEGORY_OPTIONS = ['Invoice', 'Purchase Order', 'Receipt', 'Identity Document', 'Contract', 'Bank Statement', 'Shipping Document', 'Tax Document', 'Other'];
const BUSINESS_AREA_OPTIONS = ['Finance', 'Procurement', 'Operations', 'Compliance', 'Human Resources', 'Legal', 'Sales', 'Customer Service', 'Other'];

const EMPTY_REQUEST: CreateSchemaRequest = { name: '', description: '', category: '', businessArea: '' };
const INACTIVE_MESSAGE = 'A new schema will be created with Inactive status. After creation, you can configure fields, classification rules, validation rules, workflows, testing, and publishing settings. Set the schema to Active when it is ready for use.';

const labelStyle = { display: 'block', marginBottom: 6, fontWeight: 500 } as const;
const helpStyle = { margin: '4px 0 0', fontSize: 12, color: '#6b7280' } as const;
const fieldErrorStyle = { margin: '4px 0 0', fontSize: 12, color: '#b91c1c' } as const;

export function SchemaCreationDialog({ onLaunch, onCreated, open: controlledOpen, onClose }: { onLaunch: (workspaceRoute: string) => void; onCreated?: (schemaName: string) => void; open?: boolean; onClose?: () => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = (value: boolean) => { if (controlled) { if (!value) onClose?.(); } else setInternalOpen(value); };

  const [request, setRequest] = useState<CreateSchemaRequest>(EMPTY_REQUEST);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof CreateSchemaRequest, string>>>({});
  const [serverErrors, setServerErrors] = useState<{ fieldName?: string; message: string }[]>([]);
  const [existingPackages, setExistingPackages] = useState<SchemaPackageDto[]>([]);
  const [creating, setCreating] = useState(false);

  const missingRequiredFields = !request.name.trim() || !request.category.trim();

  // Dialog lifecycle: every open starts from a clean slate and every close discards what was typed.
  const resetDialog = useCallback(() => {
    setRequest(EMPTY_REQUEST);
    setFieldErrors({});
    setServerErrors([]);
    setCreating(false);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    resetDialog();
    document.getElementById('schema-name')?.focus();
    return () => { resetDialog(); setExistingPackages([]); };
  }, [open, resetDialog]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    void listSchemaPackages({ search: '', source: 'All', status: 'All', page: 1, pageSize: 100, includeArchived: false })
      .then((response) => { if (!cancelled) setExistingPackages(response.items); })
      .catch(() => { if (!cancelled) setExistingPackages([]); });
    return () => { cancelled = true; };
  }, [open]);

  function updateRequestField(field: keyof CreateSchemaRequest, value: string) {
    setRequest((prev) => ({ ...prev, [field]: value ?? '' }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function validateForm(): boolean {
    const errors: Partial<Record<keyof CreateSchemaRequest, string>> = {};
    const name = request.name.trim();
    if (!name) errors.name = 'Schema Name is required.';
    else if (name.length > 100) errors.name = 'Schema Name must be 100 characters or fewer.';
    else if (existingPackages.some((item) => [item.documentType, getSchemaDisplayName(item)].some((existing) => existing.toLowerCase() === name.toLowerCase()))) errors.name = 'Schema Name must be unique.';
    if (!request.category.trim()) errors.category = 'Document Category is required.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleCreate() {
    if (creating || !validateForm()) return;
    setServerErrors([]);
    setCreating(true);
    try {
      const name = request.name.trim();
      const apiRequest: CustomSchemaCreateRequest = {
        packageName: name,
        documentCategory: request.category.trim(),
        businessArea: request.businessArea.trim(),
        tags: [],
        documentType: name,
        documentTypeDescription: [request.category, request.businessArea].map((value) => value.trim()).filter(Boolean).join(' / '),
        packageDisplayName: name,
        description: request.description.trim(),
        systemType: '',
        template: '',
        source: 'Tenant Defined',
      };
      const response = await createSchemaPackage(apiRequest);
      if (response.serverErrors?.length) { setServerErrors(response.serverErrors); return; }
      // Open the new schema in the designer; never return to the schema list.
      onCreated?.(name);
      onLaunch(response.workspaceRoute);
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
      <ModalShell label="Create New Schema" width="640px">
        <form onSubmit={(e) => { e.preventDefault(); }} noValidate>
          <h2>Create New Schema</h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
            <div>
              <label htmlFor="schema-name" style={labelStyle}>Schema Name *</label>
              <TextBoxComponent id="schema-name" name="name" value={request.name} placeholder="Invoice Processing" htmlAttributes={{ 'aria-label': 'Schema Name', maxLength: '100', 'aria-invalid': fieldErrors.name ? 'true' : 'false', 'aria-describedby': 'schema-name-help' }} input={(args: { value?: string }) => updateRequestField('name', args.value ?? '')} change={(args: { value?: string }) => updateRequestField('name', args.value ?? '')} />
              <p id="schema-name-help" style={helpStyle}>A unique name that identifies this schema (maximum 100 characters).</p>
              {fieldErrors.name && <p role="alert" style={fieldErrorStyle}>{fieldErrors.name}</p>}
            </div>
            <div>
              <label htmlFor="schema-description" style={labelStyle}>Description</label>
              <TextBoxComponent id="schema-description" name="description" value={request.description} multiline placeholder="Extract vendor invoice information for AP processing." htmlAttributes={{ 'aria-label': 'Description', 'aria-describedby': 'schema-description-help' }} input={(args: { value?: string }) => updateRequestField('description', args.value ?? '')} change={(args: { value?: string }) => updateRequestField('description', args.value ?? '')} />
              <p id="schema-description-help" style={helpStyle}>Briefly describe the schema purpose and the document type it supports.</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label htmlFor="document-category" style={labelStyle}>Document Category *</label>
                <DropDownListComponent id="document-category" dataSource={CATEGORY_OPTIONS} value={request.category} placeholder="Select category" htmlAttributes={{ 'aria-label': 'Document Category', 'aria-describedby': 'document-category-help' }} change={(args: { value?: string | number | boolean | null }) => updateRequestField('category', String(args.value ?? ''))} />
                <p id="document-category-help" style={helpStyle}>The type of document this schema processes.</p>
                {fieldErrors.category && <p role="alert" style={fieldErrorStyle}>{fieldErrors.category}</p>}
              </div>
              <div>
                <label htmlFor="business-area" style={labelStyle}>Business Area</label>
                <DropDownListComponent id="business-area" dataSource={BUSINESS_AREA_OPTIONS} value={request.businessArea} placeholder="Select business area" showClearButton htmlAttributes={{ 'aria-label': 'Business Area', 'aria-describedby': 'business-area-help' }} change={(args: { value?: string | number | boolean | null }) => updateRequestField('businessArea', String(args.value ?? ''))} />
                <p id="business-area-help" style={helpStyle}>The team or function that owns this schema (optional).</p>
              </div>
            </div>
          </div>

          <div role="note" style={{ marginTop: 16, padding: 12, backgroundColor: '#eff6ff', borderRadius: 4, border: '1px solid #bfdbfe', color: '#1e3a8a' }}>
            {INACTIVE_MESSAGE}
          </div>

          {serverErrors.length > 0 && (
            <div role="alert" style={{ marginTop: 16, padding: 12, backgroundColor: '#fee2e2', borderRadius: 4, border: '1px solid #fecaca' }}>
              {serverErrors.map((error, index) => (
                <p key={`${error.fieldName ?? 'err'}-${index}`} style={{ margin: '0 0 4px 0', color: '#b91c1c' }}>{error.message}</p>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
            <button type="button" className="e-btn e-outline" disabled={creating} onClick={(event) => { event.preventDefault(); handleCancel(); }}>Cancel</button>
            <button type="button" className="e-btn e-primary" disabled={creating || missingRequiredFields} onClick={(event) => { event.preventDefault(); void handleCreate(); }}>{creating ? 'Creating…' : 'Create Schema'}</button>
          </div>
        </form>
      </ModalShell>
    )}
  </>;
}
