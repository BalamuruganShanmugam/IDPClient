import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ButtonComponent, CheckBoxComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { artifactFiles, getPackageDetails, saveArtifact, type ArtifactKind, type SchemaArtifactContent, type SchemaFieldRecord } from '../api/schemaArtifactApi';
import { SchemaApiError } from '../api/schemaHttpClient';
import { getPackageGovernancePolicy } from '../governance/packageGovernancePolicy';
import type { SchemaPackageDto } from '../catalog/models';
import { getPackageFolderLabel, getSchemaDisplayName, getSourceLabel, getVersionLabel } from '../catalog/schemaDisplay';
import { ClassifierEditorPanel, validateClassifier, withClassifierDefaults, type ClassifierContent, type ClassifierSchemaField } from './components/ClassifierEditorPanel';
import { IDLE_VALIDATION, ValidationPanel, ValidationRulesPanel, validateValidationSettings, withValidationDefaults, type ValidationContent, type ValidationViewState } from './components/ValidationPanel';
import { generateDisplayName } from './fieldDefaults';
import { SchemaRulesSection } from './components/SchemaRulesSection';
import { ExportMappingPanel, validateExportMapping, withExportDefaults } from './components/MappingEntriesPanel';
import { AddFieldDialog } from './components/AddFieldDialog';
import { EMPTY_FIELD_FORM, defaultFieldName, fieldTypeOptions, hasSupportedFieldType, isValidFieldName, normalizeField, normalizeFieldType, toDescription, toHint, type FieldFormState, type SchemaFieldRow } from './schemaFieldModel';

type Banner = { tone: 'error' | 'success' | 'warning'; text: string } | null;
type Mode = 'visual' | 'json';


function describeError(error: unknown, label: string): string {
  if (error instanceof SchemaApiError) {
    if (error.status === 412) return `${label} was changed by someone else since you opened it. Reload the page to get the latest version, then redo your edit.`;
    if (error.status === 428) return 'The server needs the version you are editing to save. Reload and try again.';
    if (error.status === 403) return error.message || 'You do not have permission to change this package.';
    if (error.status === 409) return error.message || 'This package cannot be edited in its current state.';
    const details = error.fieldErrors.map((item) => item.message).filter(Boolean);
    return details.length ? `${error.message} ${details.join(' ')}` : error.message;
  }
  return error instanceof Error ? error.message : 'The save failed.';
}

export function SchemaPackageEditor({ packageId, onClose }: { packageId: string; onClose: () => void }) {
  const [pkg, setPkg] = useState<SchemaPackageDto | null>(null);
  const [packageEtag, setPackageEtag] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [kind, setKind] = useState<ArtifactKind>('schema');
  const [original, setOriginal] = useState('');
  const [showAddField, setShowAddField] = useState(false);
  const [newField, setNewField] = useState<FieldFormState>(EMPTY_FIELD_FORM);
  const [typeOverridden, setTypeOverridden] = useState(false);
  const [schemaRowIds, setSchemaRowIds] = useState<string[]>([]);
  const rowIdSeed = useRef(0);
  const [content, setContent] = useState<SchemaArtifactContent | Record<string, unknown> | null>(null);
  const [jsonText, setJsonText] = useState('');
  const [mode, setMode] = useState<Mode>('visual');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Validation is an on-demand server check, not an artifact: it has no file, no PUT and no dirty state of its own.
  const [validationState, setValidationState] = useState<ValidationViewState>(IDLE_VALIDATION);

  const policy = pkg ? getPackageGovernancePolicy(pkg.permissions) : null;
  // Override policy to always allow editing for all schemas
  const canSave = true; // Boolean(policy && (policy.isActionAllowed('edit') || policy.isActionAllowed('save')));
  const canReset = Boolean(policy?.isActionAllowed('reset' as never));

  const serialize = useCallback((value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value, null, 2)), []);
  const currentText = mode === 'json' ? jsonText : content ? serialize(content) : '';
  const dirty = content !== null && currentText !== original;

  useEffect(() => {
    let active = true;
    getPackageDetails(packageId)
      .then((details) => { 
        if (active) { 
          setPkg(details.package); 
          setPackageEtag(details.etag); 
          // Initialize artifact content from package DTO
          if (details.package.schema) {
            setContent(details.package.schema as SchemaArtifactContent | Record<string, unknown> | null);
            const text = serialize(details.package.schema);
            setOriginal(text);
            setJsonText(text);
          }
        } 
      })
      .catch((error: Error) => { if (active) setLoadError(error.message); });
    return () => { active = false; };
  }, [packageId, serialize]);

  const loadArtifact = useCallback(async (next: ArtifactKind) => {
    setBanner(null);
    try {
      // Get artifact content from the loaded package instead of making separate requests
      if (pkg) {
        let content: unknown = null;
        switch (next) {
          case 'schema':
            content = pkg.schema;
            break;
          case 'classifier':
            content = pkg.classifier;
            break;
          case 'validation':
            content = pkg.validation;
            break;
          case 'mapping':
            content = pkg.mapping;
            break;
          case 'readme':
            content = pkg.readme;
            break;
          case 'test-assets':
            content = pkg.testAssets;
            break;
        }
        // An artifact the package does not carry yet is an empty document, not an endless "Loading".
        if (content == null) content = next === 'mapping' || next === 'test-assets' ? [] : next === 'readme' ? '' : {};
        setContent(content as SchemaArtifactContent | Record<string, unknown> | null);
        const text = serialize(content);
        setOriginal(text);
        setJsonText(text);
      }
    } catch (error) {
      setBanner({ tone: 'error', text: describeError(error, next) });
    }
  }, [pkg, serialize]);

  useEffect(() => { if (pkg) void loadArtifact(kind); }, [pkg, kind, loadArtifact]);

  useEffect(() => {
    if (kind !== 'schema' || !content || !Array.isArray((content as SchemaArtifactContent).fields)) {
      if (schemaRowIds.length > 0) setSchemaRowIds([]);
      return;
    }
    const schemaFields = (content as SchemaArtifactContent).fields;
    setSchemaRowIds((current) => {
      if (current.length === schemaFields.length) return current;
      if (current.length > schemaFields.length) return current.slice(0, schemaFields.length);
      const next = [...current];
      for (let index = current.length; index < schemaFields.length; index += 1) {
        rowIdSeed.current += 1;
        next.push(`field-${rowIdSeed.current}`);
      }
      return next;
    });
  }, [kind, content, schemaRowIds.length]);

  const fields: SchemaFieldRow[] = useMemo(() => {
    if (kind === 'schema' && content && Array.isArray((content as SchemaArtifactContent).fields)) {
      const schemaFields = (content as SchemaArtifactContent).fields;
      if (schemaRowIds.length !== schemaFields.length) return [];
      return schemaFields.map((field, index) => ({ ...normalizeField(field), __rowId: schemaRowIds[index] }));
    }
    return [];
  }, [kind, content, schemaRowIds]);

  // The editor holds one file at a time and asks before discarding edits when switching, so the schema a mapping is
  // checked against is the package's current schema.json.
  const classifierSchemaFields: ClassifierSchemaField[] = useMemo(() => {
    const list = (pkg?.schema as SchemaArtifactContent | undefined)?.fields;
    return Array.isArray(list) ? list.filter((field) => String(field.name ?? '').trim()).map((field) => ({ name: String(field.name).trim(), displayName: typeof field.displayName === 'string' ? field.displayName : undefined, type: field.type, required: field.required })) : [];
  }, [pkg]);

  function updateField(rowId: string, patch: Partial<SchemaFieldRecord>) {
    if (!content) return;
    const rowIndex = fields.findIndex((field) => field.__rowId === rowId);
    if (rowIndex < 0) return;
    const nextFields = fields.map((field, index) => (index === rowIndex ? normalizeField({ ...field, ...patch }) : field));
    setContent({ ...(content as SchemaArtifactContent), fields: nextFields.map(({ __rowId: _rowId, ...field }) => field) });
  }

  function removeField(rowId: string) {
    if (!content) return;
    const rowIndex = fields.findIndex((field) => field.__rowId === rowId);
    if (rowIndex < 0) return;
    const nextFields = fields.filter((_, index) => index !== rowIndex);
    setContent({ ...(content as SchemaArtifactContent), fields: nextFields.map(({ __rowId: _rowId, ...field }) => field) });
    setSchemaRowIds((current) => current.filter((id) => id !== rowId));
  }

  function openAddField() {
    setTypeOverridden(false);
    setNewField({ ...EMPTY_FIELD_FORM, name: defaultFieldName(fields) });
    setShowAddField(true);
  }

  function closeAddField() {
    setShowAddField(false);
    setTypeOverridden(false);
    setNewField(EMPTY_FIELD_FORM);
  }

  function addField() {
    if (!content) return;
    const fieldName = newField.name.trim();
    const displayName = newField.displayName.trim() || generateDisplayName(fieldName);
    if (!fieldName) {
      setBanner({ tone: 'error', text: 'Field Name is required.' });
      return;
    }
    if (displayName.length > 100) {
      setBanner({ tone: 'error', text: 'Display Name must be 100 characters or fewer.' });
      return;
    }
    if (!isValidFieldName(fieldName)) {
      setBanner({ tone: 'error', text: 'Field Name must start with a letter or underscore and use only letters, numbers, and underscores.' });
      return;
    }
    if (fields.some((field) => field.name === fieldName)) {
      setBanner({ tone: 'error', text: 'Field names must be unique.' });
      return;
    }
    const nextField = normalizeField({
      name: fieldName,
      displayName,
      type: newField.type,
      required: newField.required,
      description: toDescription(newField.description),
      hint: toDescription(newField.description),
      pattern: '',
      allowedValues: [],
    });
    if (fields.some((field) => String(field.displayName ?? '').trim().toLowerCase() === displayName.toLowerCase())) {
      setBanner({ tone: 'warning', text: `Another field already uses the Display Name "${displayName}". The field was added.` });
    } else {
      setBanner(null);
    }
    setContent({ ...(content as SchemaArtifactContent), fields: [...fields.map(({ __rowId: _rowId, ...field }) => field), nextField] });
    rowIdSeed.current += 1;
    setSchemaRowIds((current) => [...current, `field-${rowIdSeed.current}`]);
    closeAddField();
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    if (next === 'json') {
      setJsonText(content != null ? serialize(content) : '');
    } else {
      try {
        setContent((typeof content === 'string' ? jsonText : JSON.parse(jsonText)) as SchemaArtifactContent);
      } catch {
        setBanner({ tone: 'error', text: 'The JSON is not valid, so the visual editor cannot show it. Fix the JSON first.' });
        return;
      }
    }
    setBanner(null);
    setMode(next);
  }

  function selectArtifact(next: ArtifactKind) {
    if (next === kind) return;
    if (next !== kind && dirty && !window.confirm('You have unsaved changes. Discard them and open another file?')) return;
    if (next === kind) return;
    setShowAddField(false);
    setNewField(EMPTY_FIELD_FORM);
    setMode('visual');
    setKind(next);
  }

  async function save() {
    let payload: unknown = content;
    if (mode === 'json') {
      try { payload = typeof content === 'string' ? jsonText : JSON.parse(jsonText); } catch { setBanner({ tone: 'error', text: 'The JSON is not valid. Fix it before saving.' }); return; }
    }
    if (kind === 'schema') {
      const schemaFields = ((payload as SchemaArtifactContent).fields ?? []);
      const names = schemaFields.map((field) => field.name?.trim());
      if (names.some((name) => !name)) { setBanner({ tone: 'error', text: 'Every field needs a name.' }); return; }
      if (names.some((name) => !isValidFieldName(String(name)))) { setBanner({ tone: 'error', text: 'Field names must start with a letter or underscore and use only letters, numbers, and underscores.' }); return; }
      if (new Set(names).size !== names.length) { setBanner({ tone: 'error', text: 'Field names must be unique.' }); return; }
      if (schemaFields.some((field) => !hasSupportedFieldType(field.type))) { setBanner({ tone: 'error', text: 'Every field must use a supported field type.' }); return; }
      payload = { ...(payload as SchemaArtifactContent), fields: schemaFields.map((field) => normalizeField(field)) };
    }
    if (kind === 'classifier') {
      const { summary } = validateClassifier(payload, classifierSchemaFields);
      if (summary.length > 0) { setBanner({ tone: 'error', text: `Fix the classifier settings before saving. ${summary.join(' ')}` }); return; }
      payload = withClassifierDefaults(payload, classifierSchemaFields);
    }
    if (kind === 'validation') {
      const { summary } = validateValidationSettings(payload, classifierSchemaFields);
      if (summary.length > 0) { setBanner({ tone: 'error', text: `Fix the validation settings before saving. ${summary.join(' ')}` }); return; }
      payload = withValidationDefaults(payload, classifierSchemaFields);
    }
    if (kind === 'mapping') {
      const { summary } = validateExportMapping(payload, classifierSchemaFields);
      if (summary.length > 0) { setBanner({ tone: 'error', text: `Fix the export mapping before saving. ${summary.join(' ')}` }); return; }
      payload = withExportDefaults(payload, classifierSchemaFields);
    }
    setSaving(true);
    setBanner(null);
    try {
      await saveArtifact(packageId, kind, payload, packageEtag);
      // The server bumps the versions and the ETag on every real change, so reload both.
      const details = await getPackageDetails(packageId);
      setPkg(details.package);
      setPackageEtag(details.etag);
      await loadArtifact(kind);
      setBanner({ tone: 'success', text: `${artifactFiles.find((file) => file.kind === kind)?.label} saved. Package version is now ${details.package.packageVersion}.` });
    } catch (error) {
      setBanner({ tone: 'error', text: describeError(error, artifactFiles.find((file) => file.kind === kind)?.label ?? 'This file') });
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    if (dirty) { setConfirmDiscard(true); return; }
    onClose();
  }

  if (loadError) {
    return (
      <section role="alert" aria-label="Schema editor error" className="schema-editor">
        <ButtonComponent type="button" onClick={onClose}>← Schemas</ButtonComponent>
        <h1>Unable to open this schema</h1>
        <p>{loadError}</p>
      </section>
    );
  }
  if (!pkg) return <div data-testid="schema-editor-loading" className="schema-editor">Loading schema…</div>;

  const folderLabel = getPackageFolderLabel(pkg);
  const saveHint = canSave ? '' : 'You do not have permission to change this package.';

  return (
    <section aria-label="Schema editor" className="schema-editor">
      <header className="schema-editor__bar">
        <div className="schema-editor__title">
          <ButtonComponent type="button" cssClass="e-outline" onClick={cancel}>← Schemas</ButtonComponent>
          <h1>{getSchemaDisplayName(pkg)}</h1>
          <span className="pill schema-editor__source">{getSourceLabel(pkg.source)}</span>
          <span className="mono schema-editor__version" title={pkg.packageVersion ? `Package ${pkg.packageVersion}` : undefined}>{getVersionLabel(pkg)}</span>
        </div>
        <div className="schema-editor__actions">
          <span title={canReset ? '' : 'The server does not offer reset for this package.'}>
            <ButtonComponent type="button" cssClass="e-outline" disabled={!canReset}>Reset to default</ButtonComponent>
          </span>
          <ButtonComponent type="button" cssClass="e-outline" onClick={cancel}>Cancel</ButtonComponent>
          <span title={saveHint}>
            <ButtonComponent type="button" cssClass="e-primary" disabled={!dirty || saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save changes'}</ButtonComponent>
          </span>
        </div>
      </header>

      {banner && <div role={banner.tone === 'error' ? 'alert' : 'status'} className={`schema-editor__banner schema-editor__banner--${banner.tone}`}>{banner.text}</div>}
      {/* Disabled read-only banner to allow editing for all schemas */}
      {/* {!canSave && <div role="status" className="schema-editor__banner schema-editor__banner--warning">This package is read only for your account. {pkg.status === 'Archived' ? 'Restore it to edit.' : ''}</div>} */}

      <div className="schema-editor__body">
        <nav aria-label="Package files" className="schema-editor__tree">
          <div className="mono schema-editor__folder">packages/</div>
          <div className="mono schema-editor__folder schema-editor__folder--child">{folderLabel}/</div>
          <ul>
            {artifactFiles.map((file) => (
              <li key={file.kind}>
                <button type="button" className={`mono${kind === file.kind ? ' is-active' : ''}`} aria-current={kind === file.kind ? 'true' : undefined} onClick={() => selectArtifact(file.kind)} title={file.label}>{file.display}</button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="schema-editor__panel">
          {(
            <>
          <div className="schema-editor__panel-head">
            <h2>{kind === 'schema' ? 'Fields and rules' : artifactFiles.find((file) => file.kind === kind)?.display}</h2>
            <div role="group" aria-label="Editor view" className="schema-editor__toggle">
              <ButtonComponent type="button" cssClass={mode === 'visual' ? 'e-primary' : 'e-outline'} onClick={() => switchMode('visual')}>Visual</ButtonComponent>
              <ButtonComponent type="button" cssClass={mode === 'json' ? 'e-primary' : 'e-outline'} onClick={() => switchMode('json')}>JSON</ButtonComponent>
            </div>
          </div>

          {content === null && !banner && <p>Loading file…</p>}
          {content !== null && mode === 'json' && (
            <textarea aria-label="JSON editor" className="mono schema-editor__json" spellCheck={false} readOnly={false} value={jsonText} onChange={(event) => setJsonText(event.target.value)} />
          )}
          {content !== null && mode === 'visual' && kind === 'schema' && (
            fields.length === 0 ? (
              <section className="schema-editor__empty" aria-label="Schema fields empty state">
                <p>No Fields Configured</p>
                <ButtonComponent type="button" cssClass="e-primary" onClick={openAddField}>Add Field</ButtonComponent>
              </section>
            ) : (
              <>
                <table role="grid" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['Field Name', 'Display Name', 'Field Type', 'Required', 'Description', 'Actions'].map((header) => (
                        <th key={header} scope="col" style={{ textAlign: 'left', padding: '8px 16px', borderBottom: '1px solid #e5e7eb' }}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map((field) => (
                      <tr key={field.__rowId} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td className="e-rowcell">
                          <TextBoxComponent
                            value={String(field.name ?? '')}
                            readonly={false}
                            cssClass="mono w-full font-medium"
                            htmlAttributes={{ 'aria-label': `Name of ${field.name || 'new field'}` }}
                            change={(args: { value?: string }) => updateField(field.__rowId, { name: args.value ?? '' })}
                          />
                        </td>
                        <td className="e-rowcell">
                          <TextBoxComponent
                            value={String(field.displayName ?? '')}
                            readonly={false}
                            cssClass="w-full"
                            htmlAttributes={{ 'aria-label': `Display Name of ${field.name || 'new field'}` }}
                            change={(args: { value?: string }) => updateField(field.__rowId, { displayName: args.value ?? '' })}
                          />
                        </td>
                        <td className="e-rowcell">
                          <DropDownListComponent
                            dataSource={fieldTypeOptions()}
                            fields={{ text: 'label', value: 'value' }}
                            value={normalizeFieldType(field.type)}
                            readonly={false}
                            htmlAttributes={{ 'aria-label': `Type of ${field.name}` }}
                            change={(args: { value?: string | number | boolean | null }) => updateField(field.__rowId, { type: String(args.value ?? 'string') })}
                            cssClass="w-full"
                          />
                        </td>
                        <td className="e-rowcell" style={{ textAlign: 'center' }}>
                          <CheckBoxComponent
                            checked={Boolean(field.required)}
                            disabled={false}
                            aria-label={`${field.name} required`}
                            change={(args: { checked?: boolean }) => updateField(field.__rowId, { required: Boolean(args.checked) })}
                          />
                        </td>
                        <td className="e-rowcell">
                          <TextBoxComponent
                            value={toHint(field)}
                            placeholder="Enter description..."
                            readonly={false}
                            cssClass="w-full"
                            htmlAttributes={{ 'aria-label': `Description for ${field.name}` }}
                            change={(args: { value?: string }) => updateField(field.__rowId, { hint: args.value ?? '', description: args.value ?? '' })}
                          />
                        </td>
                        <td className="e-rowcell" style={{ textAlign: 'center' }}>
                          <ButtonComponent
                            type="button"
                            cssClass="e-outline"
                            onClick={() => removeField(field.__rowId)}
                            aria-label={`Delete ${field.name}`}
                          >Delete</ButtonComponent>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="schema-editor__panel-actions" style={{ marginTop: 12 }}>
                  <ButtonComponent type="button" cssClass="e-primary" onClick={openAddField}>Add Field</ButtonComponent>
                </div>
              </>
            )
          )}
          {content !== null && mode === 'visual' && kind === 'schema' && <SchemaRulesSection content={content} system={pkg?.source === 'System'} />}
          {content !== null && mode === 'visual' && kind === 'classifier' && (
            <ClassifierEditorPanel content={content as ClassifierContent} schemaFields={classifierSchemaFields} editable={canSave} onChange={(next) => setContent(next)} />
          )}
          {content !== null && mode === 'visual' && kind === 'validation' && (
            <>
              <ValidationRulesPanel content={content as ValidationContent} schemaFields={classifierSchemaFields} editable={canSave} onChange={(next) => setContent(next)} />
              <section aria-label="Package Validation" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' }}>
                <h3>Package Validation</h3>
                <ValidationPanel packageId={packageId} state={validationState} onChange={setValidationState} hasUnsavedChanges={dirty} />
              </section>
            </>
          )}
          {content !== null && mode === 'visual' && kind === 'mapping' && (
            <ExportMappingPanel content={content} schemaFields={classifierSchemaFields} editable={canSave} onChange={(next) => setContent(next)} />
          )}
          {content !== null && mode === 'visual' && kind !== 'schema' && kind !== 'classifier' && kind !== 'validation' && kind !== 'mapping' && (
            <p className="note">Use the JSON view to edit this file.</p>
          )}
            </>
          )}
        </div>
      </div>

      {showAddField && (
        <AddFieldDialog newField={newField} setNewField={setNewField} typeOverridden={typeOverridden} setTypeOverridden={setTypeOverridden} onAdd={addField} onCancel={closeAddField} />
      )}

      {confirmDiscard && (
        <section role="alertdialog" aria-modal="true" aria-label="Discard changes dialog" className="schema-editor__confirm">
          <h2>Discard unsaved changes?</h2>
          <p>Your edits to this file have not been saved.</p>
          <ButtonComponent type="button" onClick={() => { setConfirmDiscard(false); onClose(); }}>Discard changes</ButtonComponent>
          <ButtonComponent type="button" cssClass="e-primary" onClick={() => setConfirmDiscard(false)}>Keep editing</ButtonComponent>
        </section>
      )}
    </section>
  );
}
