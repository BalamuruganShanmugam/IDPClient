import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { ButtonComponent, CheckBoxComponent } from '@syncfusion/ej2-react-buttons';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { getPackageDetails, resetPackage, saveArtifact, type ArtifactKind, type SchemaArtifactContent, type SchemaFieldRecord } from '../api/schemaArtifactApi';
import { SchemaApiError } from '../api/schemaHttpClient';
import { getPackageGovernancePolicy } from '../governance/packageGovernancePolicy';
import type { SchemaPackageDto } from '../catalog/models';
import { getSchemaDisplayName, getSourceLabel, getVersionLabel } from '../catalog/schemaDisplay';
import { ClassifierEditorPanel, validateClassifier, withClassifierDefaults, type ClassifierContent, type ClassifierSchemaField } from './components/ClassifierEditorPanel';
import { generateDisplayName } from './fieldDefaults';
import { SchemaRulesSection, validateSchemaRules } from './components/SchemaRulesSection';
import { DestinationMappingPanel, validateDestinationMapping } from './components/DestinationMappingPanel';
import { TestsPanel, validateTests } from './components/TestsPanel';
import { ClassifierAdvancedRules, validateAdvancedRules } from './components/ClassifierAdvancedRules';
import { KeywordsInput } from './components/KeywordsInput';
import { AddFieldDialog } from './components/AddFieldDialog';
import { EMPTY_FIELD_FORM, FIELD_TYPE_LABELS, childFieldsFromForm, defaultChildrenFor, defaultFieldName, fieldTypeOptions, isContainerType, isValidFieldName, normalizeField, normalizeFieldType, toKeywords, validateSchemaFields, withDisplayOrder, type FieldContext, type FieldFormState } from './schemaFieldModel';
import { mappingFields } from './schemaFieldPaths';
import { addField as addFieldAt, fieldKey, getField, moveField, namePath, removeField as removeFieldAt, siblingsOf, updateField as updateFieldAt, type FieldPath } from './schemaFieldTree';

type Banner = { tone: 'error' | 'success' | 'warning'; text: string } | null;
type Mode = 'visual' | 'json';
/** Where the Add Field dialog puts the new field: the top level, a group, or a table (as a column). */
type AddTarget = { parentPath: FieldPath | null; context: FieldContext; parentName: string };
const TOP_TARGET: AddTarget = { parentPath: null, context: 'top', parentName: '' };

function contextFor(parentType: string | null): FieldContext {
  return parentType === 'table' ? 'column' : parentType === 'object' ? 'group' : 'top';
}

// Schema.md: the designer tabs. Each editable tab saves one part of the package; the internal file names are never shown.
type DesignerTab = 'Fields' | 'Classification' | 'Settings' | 'Tests' | 'README';
const TABS: ReadonlyArray<{ tab: DesignerTab; kind: ArtifactKind | null; saved: string }> = [
  { tab: 'Fields', kind: 'schema', saved: 'Fields' },
  { tab: 'Classification', kind: 'classifier', saved: 'Classification' },
  { tab: 'Settings', kind: 'mapping', saved: 'Export mapping' },
];
// Tests and README are opened from the package file tree only; they have no tab of their own.
const FILE_NAV_ONLY: ReadonlyArray<{ tab: DesignerTab; kind: ArtifactKind | null; saved: string }> = [
  { tab: 'Tests', kind: 'test-assets', saved: 'Tests' },
  { tab: 'README', kind: 'readme', saved: 'README' },
];
const ALL_TABS = [...TABS, ...FILE_NAV_ONLY];
/** How long a "saved" message stays visible. */
export const SUCCESS_BANNER_TIMEOUT_MS = 3000;
/** Starting README.md for a pack that has none, as in Bold_IDP.html: prebuilt packs get the tuning guide, custom ones a prompt. */
export const readmeTemplate = (name: string, prebuilt: boolean) => (prebuilt
  ? `# ${name}\n\nPrebuilt schema shipped with Bold IDP.\n\n## How to tune it\n- Add or rename fields in schema.json.\n- Add keywords and patterns in classifier.json when documents are missed.\n- Keep the example tests passing before you publish a change.\n`
  : `# ${name}\n\nDescribe how this schema should be tuned.\n`);
const savedLabel = (kind: ArtifactKind) => ALL_TABS.find((item) => item.kind === kind)?.saved ?? 'Changes';



// Server messages that mean a deleted or renamed field is still used by a rule, mapping or test.
const STILL_USED = /unknown (schema )?field|not in (the )?schema|still used/i;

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
  const [tab, setTab] = useState<DesignerTab>('Fields');
  const [kind, setKind] = useState<ArtifactKind>('schema');
  const tabKind = ALL_TABS.find((item) => item.tab === tab)?.kind ?? null;
  const [original, setOriginal] = useState('');
  const [showAddField, setShowAddField] = useState(false);
  const [newField, setNewField] = useState<FieldFormState>(EMPTY_FIELD_FORM);
  const [typeOverridden, setTypeOverridden] = useState(false);
  const [addTarget, setAddTarget] = useState<AddTarget>(TOP_TARGET);
  // Tables and groups start expanded so their columns are visible; this holds the ones the person collapsed.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [content, setContent] = useState<SchemaArtifactContent | Record<string, unknown> | null>(null);
  const [jsonText, setJsonText] = useState('');
  const [mode, setMode] = useState<Mode>('visual');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [breakingChanges, setBreakingChanges] = useState<string[] | null>(null);
  const [resetDialog, setResetDialog] = useState<{ changes: string[] } | null>(null);
  const [fieldInUse, setFieldInUse] = useState<string[] | null>(null);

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
        // README.md is Markdown text. An empty one starts from the pack template; that is an edit until saved.
        const readmeText = next === 'readme' ? (typeof content === 'string' ? content : '') : '';
        if (next === 'readme') content = readmeText || readmeTemplate(getSchemaDisplayName(pkg), pkg.source === 'System');
        setContent(content as SchemaArtifactContent | Record<string, unknown> | null);
        const text = serialize(content);
        setOriginal(next === 'readme' ? readmeText : text);
        setJsonText(text);
      }
    } catch (error) {
      setBanner({ tone: 'error', text: describeError(error, next) });
    }
  }, [pkg, serialize]);

  // Reloading after a save keeps the "saved" banner; opening another file clears it.
  useEffect(() => { if (pkg) void loadArtifact(kind); }, [pkg, kind, loadArtifact]);
  useEffect(() => { setBanner(null); }, [kind]);
  // A success message closes by itself; errors and warnings stay until the user fixes them.
  useEffect(() => {
    if (banner?.tone !== 'success') return undefined;
    const timer = window.setTimeout(() => setBanner(null), SUCCESS_BANNER_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [banner]);

  // Raw nested fields of schema.json. Rows render from these, so a row's key follows its field object (schemaFieldTree).
  const fields: SchemaFieldRecord[] = useMemo(() => {
    if (kind === 'schema' && content && Array.isArray((content as SchemaArtifactContent).fields)) return (content as SchemaArtifactContent).fields;
    return [];
  }, [kind, content]);

  // The editor holds one file at a time and asks before discarding edits when switching, so the schema a mapping is
  // checked against is the package's current schema.json.
  const classifierSchemaFields: ClassifierSchemaField[] = useMemo(() => {
    const list = (pkg?.schema as SchemaArtifactContent | undefined)?.fields;
    return Array.isArray(list) ? list.filter((field) => String(field.name ?? '').trim()).map((field) => ({ name: String(field.name).trim(), displayName: typeof field.displayName === 'string' ? field.displayName : undefined, type: field.type, required: field.required })) : [];
  }, [pkg]);

  // FR-7D.6: mappings name top-level fields and group members by path (tables map whole).
  const savedSchemaFields: SchemaFieldRecord[] = useMemo(() => {
    const list = (pkg?.schema as SchemaArtifactContent | undefined)?.fields;
    return Array.isArray(list) ? list : [];
  }, [pkg]);
  const mappingSchemaFields = useMemo(() => mappingFields(savedSchemaFields), [savedSchemaFields]);

  function setFields(next: SchemaFieldRecord[]) {
    if (!content) return;
    setContent({ ...(content as SchemaArtifactContent), fields: next });
  }

  function updateField(path: FieldPath, patch: Partial<SchemaFieldRecord>) {
    const existing = getField(fields, path);
    if (!existing) return;
    const oldType = normalizeFieldType(existing.type);
    const newType = patch.type === undefined ? oldType : normalizeFieldType(patch.type);
    const oldChildren = Array.isArray(existing.children) ? existing.children : [];
    if (newType !== oldType && !isContainerType(newType) && oldChildren.length > 0) {
      const noun = oldType === 'table' ? 'column' : 'field';
      const ok = window.confirm(`Changing ${namePath(fields, path)} to ${FIELD_TYPE_LABELS[newType]} removes its ${oldChildren.length} ${noun}${oldChildren.length === 1 ? '' : 's'}. Continue?`);
      if (!ok) return;
    }
    setFields(updateFieldAt(fields, path, (field) => {
      const next = normalizeField({ ...field, ...patch });
      if (isContainerType(newType)) {
        // Keep the same child objects (and so their row keys) unless the type change means they must be rebuilt.
        if (newType === oldType && oldChildren.length > 0) next.children = oldChildren;
        else if (oldChildren.length === 0) next.children = childFieldsFromForm(defaultChildrenFor(newType, String(field.name ?? '')));
      }
      return next;
    }));
  }

  function removeField(path: FieldPath) {
    setFields(removeFieldAt(fields, path));
  }

  function toggleCollapsed(field: SchemaFieldRecord) {
    const key = fieldKey(field);
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function openAddField(target: AddTarget = TOP_TARGET) {
    const siblings = target.parentPath ? (getField(fields, target.parentPath)?.children ?? []) : fields;
    setAddTarget(target);
    setTypeOverridden(target.context === 'column');
    setNewField({ ...EMPTY_FIELD_FORM, name: target.context === 'column' ? `Column${siblings.length + 1}` : defaultFieldName(siblings) });
    setShowAddField(true);
  }

  function closeAddField() {
    setShowAddField(false);
    setTypeOverridden(false);
    setAddTarget(TOP_TARGET);
    setNewField(EMPTY_FIELD_FORM);
  }

  function addField() {
    if (!content) return;
    const fieldName = newField.name.trim();
    const displayName = newField.displayName.trim() || generateDisplayName(fieldName);
    const siblings = addTarget.parentPath ? (getField(fields, addTarget.parentPath)?.children ?? []) : fields;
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
    if (siblings.some((field) => String(field.name ?? '').toLowerCase() === fieldName.toLowerCase())) {
      setBanner({ tone: 'error', text: addTarget.parentPath ? `${addTarget.parentName} already has a field named ${fieldName}.` : 'Field names must be unique.' });
      return;
    }
    const type = normalizeFieldType(newField.type);
    const container = isContainerType(type);
    if (container) {
      const noun = type === 'table' ? 'column' : 'field';
      const names = newField.children.map((row) => row.name.trim());
      if (names.length === 0) { setBanner({ tone: 'error', text: `Add at least one ${noun} to ${fieldName}.` }); return; }
      if (names.some((name) => !isValidFieldName(name))) { setBanner({ tone: 'error', text: `Every ${noun} of ${fieldName} needs a name that starts with a letter or underscore and uses only letters, numbers, and underscores.` }); return; }
      if (new Set(names.map((name) => name.toLowerCase())).size !== names.length) { setBanner({ tone: 'error', text: `${fieldName} has two ${noun}s with the same name.` }); return; }
    }
    const nextField = normalizeField({
      name: fieldName,
      displayName,
      type,
      required: newField.required,
      keywords: newField.keywords,
      ...(container ? { children: childFieldsFromForm(newField.children) } : {}),
    });
    if (siblings.some((field) => String(field.displayName ?? '').trim().toLowerCase() === displayName.toLowerCase())) {
      setBanner({ tone: 'warning', text: `Another field already uses the Display Name "${displayName}". The field was added.` });
    } else {
      setBanner(null);
    }
    if (addTarget.parentPath) {
      // Show the new column or field: expand the table or group it was added to.
      const parent = getField(fields, addTarget.parentPath);
      if (parent) setCollapsed((current) => { const next = new Set(current); next.delete(fieldKey(parent)); return next; });
    }
    setFields(addFieldAt(fields, addTarget.parentPath, nextField));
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

  function selectTab(next: DesignerTab) {
    if (next === tab) return;
    if (dirty && !window.confirm('You have unsaved changes. Discard them and open another tab?')) return;
    const nextKind = ALL_TABS.find((item) => item.tab === next)?.kind ?? null;
    setShowAddField(false);
    setNewField(EMPTY_FIELD_FORM);
    // README is a plain text file, so it opens in the text editor only.
    setMode(next === 'README' ? 'json' : 'visual');
    setTab(next);
    if (nextKind && nextKind !== kind) setKind(nextKind);
    else if (dirty) void loadArtifact(kind);
    if (!nextKind) setBanner(null);
  }

  async function save(confirmBreakingChanges = false) {
    let payload: unknown = content;
    if (mode === 'json') {
      try { payload = typeof content === 'string' ? jsonText : JSON.parse(jsonText); } catch { setBanner({ tone: 'error', text: 'The JSON is not valid. Fix it before saving.' }); return; }
    }
    if (kind === 'schema') {
      const schemaFields = ((payload as SchemaArtifactContent).fields ?? []);
      const problems = validateSchemaFields(schemaFields);
      if (problems.length > 0) { setBanner({ tone: 'error', text: problems.join(' ') }); return; }
      const ruleProblems = validateSchemaRules(payload);
      if (ruleProblems.length > 0) { setBanner({ tone: 'error', text: `Fix the rules before saving. ${ruleProblems.join(' ')}` }); return; }
      payload = { ...(payload as SchemaArtifactContent), fields: withDisplayOrder(schemaFields.map((field) => normalizeField(field))) };
    }
    if (kind === 'classifier') {
      const summary = [...validateClassifier(payload, classifierSchemaFields).summary, ...validateAdvancedRules(payload)];
      if (summary.length > 0) { setBanner({ tone: 'error', text: `Fix the classifier settings before saving. ${summary.join(' ')}` }); return; }
      payload = withClassifierDefaults(payload, classifierSchemaFields);
    }
    if (kind === 'mapping') {
      const summary = validateDestinationMapping(payload, mappingSchemaFields);
      if (summary.length > 0) { setBanner({ tone: 'error', text: `Fix the export mapping before saving. ${summary.join(' ')}` }); return; }
    }
    if (kind === 'test-assets') {
      const summary = validateTests(payload);
      if (summary.length > 0) { setBanner({ tone: 'error', text: `Fix the tests before saving. ${summary.join(' ')}` }); return; }
    }
    setSaving(true);
    setBanner(null);
    try {
      await saveArtifact(packageId, kind, payload, packageEtag, confirmBreakingChanges);
      // The server bumps the versions and the ETag on every real change, so reload both.
      const details = await getPackageDetails(packageId);
      setPkg(details.package);
      setPackageEtag(details.etag);
      await loadArtifact(kind);
      setBanner({ tone: 'success', text: `${savedLabel(kind)} saved. Package version is now ${details.package.packageVersion}.` });
      setBreakingChanges(null);
    } catch (error) {
      if (error instanceof SchemaApiError && error.status === 409 && error.title === 'BreakingChange') setBreakingChanges(error.problems);
      else if (kind === 'schema' && error instanceof SchemaApiError && error.status === 422 && error.problems.some((item) => STILL_USED.test(item))) setFieldInUse(error.problems);
      else setBanner({ tone: 'error', text: describeError(error, savedLabel(kind)) });
    } finally {
      setSaving(false);
    }
  }

  async function reset(confirmBreakingChanges: boolean) {
    setSaving(true);
    setBanner(null);
    try {
      await resetPackage(packageId, confirmBreakingChanges);
      const details = await getPackageDetails(packageId);
      setPkg(details.package);
      setPackageEtag(details.etag);
      if (kind) await loadArtifact(kind);
      setResetDialog(null);
      setBanner({ tone: 'success', text: `Schema reset to its default. Package version is now ${details.package.packageVersion}.` });
    } catch (error) {
      if (error instanceof SchemaApiError && error.status === 409 && error.title === 'BreakingChange') setResetDialog({ changes: error.problems });
      else { setResetDialog(null); setBanner({ tone: 'error', text: describeError(error, 'Reset') }); }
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

  const saveHint = canSave ? '' : 'You do not have permission to change this package.';

  /**
   * One row per field, with a table's columns or a group's fields indented beneath it (FR-7D.1, ABBYY Vantage data form).
   * Top-level rows are labelled by name and nested rows by dotted path, such as "LineItems.Quantity".
   */
  function renderRows(list: SchemaFieldRecord[], parentPath: FieldPath, depth: number, parentType: string | null): JSX.Element[] {
    const context = contextFor(parentType);
    return list.map((field, index) => {
      const path = [...parentPath, index];
      const label = path.length === 1 ? String(field.name || 'new field') : namePath(fields, path);
      const type = normalizeFieldType(field.type);
      const container = isContainerType(type);
      const children = Array.isArray(field.children) ? field.children : [];
      const key = fieldKey(field);
      const expanded = container && !collapsed.has(key);
      const childNoun = type === 'table' ? 'column' : 'field';
      const siblingCount = siblingsOf(fields, path).length;
      const displayName = String(field.displayName ?? '').trim() || generateDisplayName(String(field.name ?? ''));
      return (
        <Fragment key={key}>
          <tr data-depth={depth} className={depth > 0 ? 'schema-editor__child-row' : undefined} style={{ borderBottom: '1px solid #e5e7eb', background: depth > 0 ? 'rgba(127, 127, 127, 0.05)' : undefined }}>
            <td className="e-rowcell">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingLeft: depth * 24 }}>
                <span style={{ display: 'inline-flex', width: 20, justifyContent: 'center' }}>
                  {container ? (
                    <button type="button" className="schema-editor__toggle-row" aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${label}`} onClick={() => toggleCollapsed(field)} style={{ border: 'none', background: 'none', cursor: 'pointer', width: 20 }}>
                      {expanded ? '▾' : '▸'}
                    </button>
                  ) : <span aria-hidden="true" style={{ width: depth > 0 ? 20 : 0 }} />}
                </span>
                <TextBoxComponent
                  value={String(field.name ?? '')}
                  readonly={false}
                  cssClass="mono w-full font-medium"
                  htmlAttributes={{ 'aria-label': `Name of ${label}` }}
                  change={(args: { value?: string }) => updateField(path, { name: args.value ?? '' })}
                />
              </div>
            </td>
            <td className="e-rowcell">
              <TextBoxComponent
                value={displayName}
                readonly={false}
                cssClass="w-full"
                htmlAttributes={{ 'aria-label': `Display Name of ${label}` }}
                change={(args: { value?: string }) => updateField(path, { displayName: args.value ?? '' })}
              />
            </td>
            <td className="e-rowcell">
              <DropDownListComponent
                dataSource={fieldTypeOptions(context, field.type)}
                fields={{ text: 'label', value: 'value' }}
                value={type}
                readonly={false}
                htmlAttributes={{ 'aria-label': `Type of ${label}` }}
                change={(args: { value?: string | number | boolean | null }) => updateField(path, { type: String(args.value ?? 'string') })}
                cssClass="w-full"
              />
              {container && <div className="note" style={{ fontSize: 12, marginTop: 4 }}>{children.length} {childNoun}{children.length === 1 ? '' : 's'}</div>}
            </td>
            <td className="e-rowcell" style={{ textAlign: 'center' }}>
              <CheckBoxComponent
                checked={Boolean(field.required)}
                disabled={false}
                aria-label={`${label} required`}
                change={(args: { checked?: boolean }) => updateField(path, { required: Boolean(args.checked) })}
              />
            </td>
            <td className="e-rowcell">
              <input
                type="number"
                className="e-input"
                min={50}
                max={100}
                step={1}
                placeholder="90"
                style={{ width: 68 }}
                aria-label={`${label} confidence threshold`}
                value={field.confidenceThreshold ?? 90}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  if (!raw) return updateField(path, { confidenceThreshold: 90 });
                  const n = Number(raw);
                  if (!Number.isNaN(n)) updateField(path, { confidenceThreshold: Math.min(100, Math.max(50, Math.round(n))) });
                }}
              />
            </td>
            <td className="e-rowcell">
              <KeywordsInput label={label} keywords={toKeywords(field)} onChange={(keywords) => updateField(path, { keywords })} />
            </td>
            <td className="e-rowcell" style={{ whiteSpace: 'nowrap' }}>
              <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                <ButtonComponent type="button" cssClass="e-flat" disabled={index === 0} onClick={() => setFields(moveField(fields, path, -1))} aria-label={`Move ${label} up`}>↑</ButtonComponent>
                <ButtonComponent type="button" cssClass="e-flat" disabled={index === siblingCount - 1} onClick={() => setFields(moveField(fields, path, 1))} aria-label={`Move ${label} down`}>↓</ButtonComponent>
                <span style={{ display: 'inline-flex' }}>
                  {container && (
                    <ButtonComponent
                      type="button"
                      cssClass="e-outline"
                      onClick={() => openAddField({ parentPath: path, context: type === 'table' ? 'column' : 'group', parentName: label })}
                      aria-label={`Add ${childNoun} to ${label}`}
                    >{type === 'table' ? 'Add column' : 'Add field'}</ButtonComponent>
                  )}
                </span>
                <ButtonComponent type="button" cssClass="e-outline" onClick={() => removeField(path)} aria-label={`Delete ${label}`}>Delete</ButtonComponent>
              </span>
            </td>
          </tr>
          {expanded && renderRows(children, path, depth + 1, type)}
        </Fragment>
      );
    });
  }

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
            <ButtonComponent type="button" cssClass="e-outline" disabled={!canReset || saving} onClick={() => setResetDialog({ changes: [] })}>Reset to default</ButtonComponent>
          </span>
          <ButtonComponent type="button" cssClass="e-outline" onClick={cancel}>Cancel</ButtonComponent>
          <span title={saveHint}>
            <ButtonComponent type="button" cssClass="e-primary" disabled={!tabKind || !dirty || saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save changes'}</ButtonComponent>
          </span>
        </div>
      </header>

      {banner && <div role={banner.tone === 'error' ? 'alert' : 'status'} className={`schema-editor__banner schema-editor__banner--${banner.tone}`}>{banner.text}</div>}
      {/* Disabled read-only banner to allow editing for all schemas */}
      {/* {!canSave && <div role="status" className="schema-editor__banner schema-editor__banner--warning">This package is read only for your account. {pkg.status === 'Archived' ? 'Restore it to edit.' : ''}</div>} */}

      <div className="schema-editor__body" style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 248px) minmax(0, 1fr)', gap: 24, alignItems: 'start' }}>
        <nav aria-label="Package files" style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '16px 12px', boxShadow: '0 1px 4px rgba(0,0,0,.05)', display: 'grid', gap: 2 }}>
          <div className="mono" style={{ color: '#5a6b7f', fontSize: 13, padding: '2px 8px 6px', overflowWrap: 'anywhere' }}>packs/{packageId}/</div>
          {[
            { tab: 'Fields' as const, label: 'schema.json' },
            { tab: 'Classification' as const, label: 'classifier.json' },
            { tab: 'Settings' as const, label: 'mappings/destination.json' },
            { tab: 'Tests' as const, label: `tests/ (${Array.isArray(pkg.testAssets) ? pkg.testAssets.length : 0})` },
            { tab: 'README' as const, label: 'README.md' },
          ].map((file) => {
            const active = tab === file.tab;
            return (
              <button
                key={file.tab}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => selectTab(file.tab)}
                className="mono"
                style={{ display: 'block', width: '100%', textAlign: 'left', border: 0, borderRadius: 8, padding: '8px 10px', cursor: 'pointer', fontSize: 13, background: active ? '#e6f0ff' : 'transparent', color: active ? '#0b57d0' : 'inherit' }}
              >
                {file.label}
              </button>
            );
          })}
        </nav>
        <div className="schema-editor__panel" role="tabpanel" aria-label={tab} style={{ minWidth: 0 }}>
          {tabKind && (
            <>
          <div className="schema-editor__panel-head">
            <h2>{kind === 'schema' ? 'Fields and rules' : kind === 'mapping' ? 'Export mapping' : kind === 'classifier' ? 'Classifier' : tab === 'README' ? 'README.md' : tab}</h2>
            {kind !== 'readme' && (
              <div role="group" aria-label="Editor view" className="schema-editor__toggle">
                <ButtonComponent type="button" cssClass={mode === 'visual' ? 'e-primary' : 'e-outline'} onClick={() => switchMode('visual')}>Visual</ButtonComponent>
                <ButtonComponent type="button" cssClass={mode === 'json' ? 'e-primary' : 'e-outline'} onClick={() => switchMode('json')}>JSON</ButtonComponent>
              </div>
            )}
          </div>

          {content === null && !banner && <p>Loading file…</p>}
          {content !== null && kind === 'readme' && (
            <>
              <p className="note" style={{ margin: '0 0 8px' }}>Tuning notes for whoever maintains this schema next.</p>
              <textarea aria-label="README" rows={16} className="mono" style={{ width: '100%', border: '1px solid #e1e8f0', background: '#f4f7fb', borderRadius: 8, padding: 10, boxSizing: 'border-box', resize: 'vertical' }} spellCheck={false} value={jsonText} onChange={(event) => setJsonText(event.target.value)} />
            </>
          )}
          {content !== null && mode === 'json' && kind !== 'readme' && (
            <textarea aria-label="JSON editor" className="mono schema-editor__json" spellCheck={false} readOnly={false} value={jsonText} onChange={(event) => setJsonText(event.target.value)} />
          )}
          {content !== null && mode === 'visual' && kind === 'schema' && (
            fields.length === 0 ? (
              <section className="schema-editor__empty" aria-label="Schema fields empty state">
                <p>No Fields Configured</p>
                <ButtonComponent type="button" cssClass="e-primary" onClick={() => openAddField()}>Add Field</ButtonComponent>
              </section>
            ) : (
              <>
                <table role="grid" className="schema-editor__grid e-grid" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['Field Name', 'Display Name', 'Field Type', 'Required', 'Confidence %', 'Field Aliases', 'Actions'].map((header) => (
                        <th key={header} scope="col" style={{ textAlign: 'left', padding: '8px 16px', borderBottom: '1px solid #e5e7eb' }}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>{renderRows(fields, [], 0, null)}</tbody>
                </table>
                <div className="schema-editor__panel-actions" style={{ marginTop: 12 }}>
                  <ButtonComponent type="button" cssClass="e-primary" onClick={() => openAddField()}>Add Field</ButtonComponent>
                </div>
              </>
            )
          )}
          {content !== null && mode === 'visual' && kind === 'schema' && <SchemaRulesSection content={content} onChange={(next) => setContent(next as SchemaArtifactContent)} />}
          {content !== null && mode === 'visual' && kind === 'classifier' && (
            <>
              <ClassifierEditorPanel content={content as ClassifierContent} schemaFields={classifierSchemaFields} editable={canSave} onChange={(next) => setContent(next)} />
              <ClassifierAdvancedRules content={content} documentType={pkg.documentType || getSchemaDisplayName(pkg)} editable={canSave} onChange={(next) => setContent(next)} />
            </>
          )}
          {content !== null && mode === 'visual' && kind === 'mapping' && (
            <DestinationMappingPanel content={content} schemaFields={mappingSchemaFields} documentType={pkg.documentType || getSchemaDisplayName(pkg)} editable={canSave} onChange={(next) => setContent(next)} />
          )}
          {content !== null && mode === 'visual' && kind === 'test-assets' && (
            <TestsPanel content={content} schemaFields={classifierSchemaFields} documentType={pkg.documentType || getSchemaDisplayName(pkg)} editable={canSave} onChange={(next) => setContent(next as unknown as Record<string, unknown>)} />
          )}
            </>
          )}
        </div>
      </div>

      {showAddField && (
        <AddFieldDialog newField={newField} setNewField={setNewField} typeOverridden={typeOverridden} setTypeOverridden={setTypeOverridden} onAdd={addField} onCancel={closeAddField} context={addTarget.context} parentName={addTarget.parentName} />
      )}

      {confirmDiscard && (
        <section role="alertdialog" aria-modal="true" aria-label="Discard changes dialog" className="schema-editor__confirm">
          <h2>Discard unsaved changes?</h2>
          <p>Your edits to this file have not been saved.</p>
          <ButtonComponent type="button" onClick={() => { setConfirmDiscard(false); onClose(); }}>Discard changes</ButtonComponent>
          <ButtonComponent type="button" cssClass="e-primary" onClick={() => setConfirmDiscard(false)}>Keep editing</ButtonComponent>
        </section>
      )}
      {resetDialog && (
        <section role="alertdialog" aria-modal="true" aria-label="Reset to default dialog" className="schema-editor__confirm">
          <h2>Reset this schema to its default?</h2>
          <p>All changes to this built-in schema, including fields, rules and mappings, are replaced by the shipped definition.</p>
          {resetDialog.changes.length > 0 && (
            <>
              <p>These changes affect documents already processed. Existing documents keep their stored values, but a removed, renamed or retyped field no longer appears in review or export.</p>
              <ul>{resetDialog.changes.map((change) => <li key={change}>{change}</li>)}</ul>
            </>
          )}
          <ButtonComponent type="button" onClick={() => setResetDialog(null)}>Cancel</ButtonComponent>
          <ButtonComponent type="button" cssClass="e-primary" disabled={saving} onClick={() => void reset(resetDialog.changes.length > 0)}>{resetDialog.changes.length > 0 ? 'Reset anyway' : 'Reset to default'}</ButtonComponent>
        </section>
      )}
      {breakingChanges && (
        <section role="alertdialog" aria-modal="true" aria-label="Confirm schema changes dialog" className="schema-editor__confirm">
          <h2>These changes affect documents already processed</h2>
          <p>Existing documents keep their stored values, but a removed, renamed or retyped field no longer appears in review or export.</p>
          <ul>{breakingChanges.map((change) => <li key={change}>{change}</li>)}</ul>
          <ButtonComponent type="button" onClick={() => setBreakingChanges(null)}>Cancel</ButtonComponent>
          <ButtonComponent type="button" cssClass="e-primary" disabled={saving} onClick={() => void save(true)}>Save anyway</ButtonComponent>
        </section>
      )}
      {fieldInUse && (
        <section role="alertdialog" aria-modal="true" aria-label="Field in use dialog" className="schema-editor__confirm">
          <h2>This field is still in use</h2>
          <p>Remove or update these rules, mappings and tests first, then delete the field. Nothing was saved.</p>
          <ul>{fieldInUse.map((item) => <li key={item}>{item}</li>)}</ul>
          <ButtonComponent type="button" cssClass="e-primary" onClick={() => setFieldInUse(null)}>OK</ButtonComponent>
        </section>
      )}
    </section>
  );
}
