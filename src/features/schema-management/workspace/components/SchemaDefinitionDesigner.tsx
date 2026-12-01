import { useEffect, useMemo, useState } from 'react';
import { DialogComponent } from '@syncfusion/ej2-react-popups';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Resize, RowDD, Toolbar } from '@syncfusion/ej2-react-grids';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { saveSchemaDefinition } from '../api/schemaDesignerApi';
import { disabledState, enabledState } from '../packageManagement';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';
import type { SchemaDefinitionModel, SchemaFieldError, SchemaFieldModel, SchemaFieldType, SchemaSaveResponse, SchemaDesignerState } from '../models';

const fieldTypes: SchemaFieldType[] = ['string', 'number', 'decimal', 'integer', 'date', 'boolean', 'currency', 'table'];

function joinValues(values: string[]) {
  return values.length ? values.join(', ') : '—';
}

function fieldErrorMessage(field: SchemaFieldModel, serverErrors: SchemaFieldError[]) {
  return serverErrors.find((error) => error.fieldId === field.id || error.fieldName === field.name)?.message ?? '';
}

function createNewField(order: number): SchemaFieldModel {
  return {
    id: `field-${Date.now()}`,
    name: '',
    dataType: 'string',
    required: false,
    pattern: '',
    allowedValues: [],
    displayOrder: order,
  };
}

function applyResponse(current: SchemaDesignerState, response: SchemaSaveResponse): SchemaDesignerState {
  return response.serverErrors.length > 0
    ? { ...current, serverErrors: response.serverErrors }
    : {
      ...current,
      definition: response.definition,
      packageState: response.packageState,
      serverErrors: response.serverErrors,
      dirty: false,
    };
}

export function SchemaDefinitionDesigner({ state: initialState, onStateChange }: { state: SchemaDesignerState; onStateChange?: (state: SchemaDesignerState) => void }) {
  const [state, setState] = useState(initialState);

  useEffect(() => {
    setState(initialState);
  }, [initialState]);
  const [activeTab, setActiveTab] = useState<'designer' | 'json'>('designer');
  const [dialogMode, setDialogMode] = useState<'add' | 'edit' | 'delete' | null>(null);
  const [draft, setDraft] = useState<SchemaFieldModel | null>(null);

  const policy = getPackageGovernancePolicy(state.permissions);
  const orderedFields = useMemo(() => [...state.definition.fields].sort((left, right) => left.displayOrder - right.displayOrder), [state.definition.fields]);

  function emit(next: SchemaDesignerState) {
    setState(next);
    onStateChange?.(next);
  }

  function openAdd() {
    const next = createNewField(state.definition.fields.length + 1);
    setDraft(next);
    setDialogMode('add');
  }

  function openEdit(field: SchemaFieldModel) {
    setDraft({ ...field, allowedValues: [...field.allowedValues] });
    setDialogMode('edit');
  }

  function openDelete(field: SchemaFieldModel) {
    setDraft(field);
    setDialogMode('delete');
  }

  function saveDraft() {
    if (!draft) return;
    const nextFields = dialogMode === 'edit'
      ? orderedFields.map((field) => (field.id === draft.id ? draft : field))
      : [...orderedFields, draft];
    nextFields.forEach((field, index) => { field.displayOrder = index + 1; });
    emit({ ...state, definition: { fields: nextFields }, dirty: true });
    setDialogMode(null);
    setDraft(null);
  }

  function deleteField() {
    if (!draft) return;
    const nextFields = orderedFields.filter((field) => field.id !== draft.id).map((field, index) => ({ ...field, displayOrder: index + 1 }));
    emit({ ...state, definition: { fields: nextFields }, dirty: true });
    setDialogMode(null);
    setDraft(null);
  }

  function moveField(index: number, direction: -1 | 1) {
    const nextFields = [...orderedFields];
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= nextFields.length) return;
    [nextFields[index], nextFields[swapIndex]] = [nextFields[swapIndex], nextFields[index]];
    const normalized = nextFields.map((field, currentIndex) => ({ ...field, displayOrder: currentIndex + 1 }));
    emit({ ...state, definition: { fields: normalized }, dirty: true });
  }

  async function save() {
    const response = await saveSchemaDefinition({ packageId: state.packageId, definition: state.definition });
    emit(applyResponse(state, response));
  }

  const columns = [
    'Field Name',
    'Data Type',
    'Required',
    'Pattern',
    'Allowed Values',
    'Display Order',
    'Actions',
  ];

  return (
    <section aria-label="Schema Definition Designer">
      <div className="badge" aria-label="Schema designer banner">Schema definition authoring</div>
      {policy.banners.map((banner) => (
        <div key={banner.label} role="status" aria-label={banner.label}>{banner.message}</div>
      ))}
      <p aria-label="Package State">{state.packageState}</p>

      <div className="toolbar" aria-label="Schema Designer Toolbar">
        <button type="button" onClick={openAdd} disabled={!policy.isEditable}>Add Field</button>
        <button type="button" onClick={() => void save()} disabled={!policy.allowedActions.includes('save')}>Save</button>
        <button type="button" onClick={() => emit({ ...state, packageState: disabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('archive')}>Disable</button>
        <button type="button" onClick={() => emit({ ...state, packageState: enabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('restore')}>Enable</button>
        <button type="button" onClick={() => setActiveTab(activeTab === 'designer' ? 'json' : 'designer')}>Toggle JSON View</button>
      </div>

      {state.serverErrors.length > 0 && (
        <section aria-label="Schema Validation Area" role="alert">
          <h2>Server Errors</h2>
          <ul>{state.serverErrors.map((error, index) => <li key={`${error.fieldName ?? 'schema'}-${index}`}>{error.message}</li>)}</ul>
        </section>
      )}

      <TabComponent selectedItem={activeTab === 'designer' ? 0 : 1} selecting={(args) => setActiveTab(args.selectingIndex === 0 ? 'designer' : 'json')}>
        <TabItemsDirective>
          <TabItemDirective header={{ text: 'Designer' }} content={() => (
            <GridComponent dataSource={orderedFields} allowPaging allowSorting allowResizing>
              <ColumnsDirective>
                <ColumnDirective field="name" headerText={columns[0]} />
                <ColumnDirective field="dataType" headerText={columns[1]} />
                <ColumnDirective field="required" headerText={columns[2]} />
                <ColumnDirective field="pattern" headerText={columns[3]} />
                <ColumnDirective field="allowedValues" headerText={columns[4]} template={(field: SchemaFieldModel) => joinValues(field.allowedValues)} />
                <ColumnDirective field="displayOrder" headerText={columns[5]} />
                <ColumnDirective headerText={columns[6]} template={(field: SchemaFieldModel, index: number) => (
                  <div>
                    <button type="button" aria-label={`Edit ${field.name}`} onClick={() => openEdit(field)}>Edit</button>
                    <button type="button" aria-label={`Delete ${field.name}`} onClick={() => openDelete(field)}>Delete</button>
                    <button type="button" aria-label={`Move ${field.name} up`} onClick={() => moveField(index, -1)}>Move Up</button>
                    <button type="button" aria-label={`Move ${field.name} down`} onClick={() => moveField(index, 1)}>Move Down</button>
                    {fieldErrorMessage(field, state.serverErrors) && <span role="alert">{fieldErrorMessage(field, state.serverErrors)}</span>}
                  </div>
                )} />
              </ColumnsDirective>
              <Inject services={[Page, Resize, RowDD, Toolbar]} />
            </GridComponent>
          )} />
          <TabItemDirective header={{ text: 'JSON' }} content={() => (
            <pre aria-label="Schema JSON View">{JSON.stringify({ fields: orderedFields }, null, 2)}</pre>
          )} />
        </TabItemsDirective>
      </TabComponent>

      {dialogMode && draft && (
        <DialogComponent visible isModal showCloseIcon closeOnEscape target={document.body} aria-label={dialogMode === 'delete' ? 'Delete Field Dialog' : dialogMode === 'edit' ? 'Edit Field Dialog' : 'Add Field Dialog'}>
          {dialogMode !== 'delete' && (
            <div>
              <label htmlFor="field-name">Field Name</label>
              <input id="field-name" aria-label="Field Name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              <label htmlFor="field-type">Data Type</label>
              <select id="field-type" aria-label="Data Type" value={draft.dataType} onChange={(event) => setDraft({ ...draft, dataType: event.target.value as SchemaFieldType })}>
                {fieldTypes.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <label><input type="checkbox" checked={draft.required} onChange={(event) => setDraft({ ...draft, required: event.target.checked })} /> Required</label>
              <label htmlFor="field-pattern">Pattern</label>
              <input id="field-pattern" aria-label="Pattern" value={draft.pattern} onChange={(event) => setDraft({ ...draft, pattern: event.target.value })} />
              <label htmlFor="field-values">Allowed Values</label>
              <input id="field-values" aria-label="Allowed Values" value={draft.allowedValues.join(', ')} onChange={(event) => setDraft({ ...draft, allowedValues: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) })} />
              <label htmlFor="field-order">Display Order</label>
              <input id="field-order" aria-label="Display Order" type="number" value={draft.displayOrder} onChange={(event) => setDraft({ ...draft, displayOrder: Number(event.target.value) })} />
            </div>
          )}
          {dialogMode === 'delete' && <p>Delete {draft.name || 'this field'}?</p>}
          <div>
            {dialogMode === 'delete' ? (
              <>
                <button type="button" onClick={deleteField}>Delete</button>
                <button type="button" onClick={() => { setDialogMode(null); setDraft(null); }}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" onClick={saveDraft}>Save</button>
                <button type="button" onClick={() => { setDialogMode(null); setDraft(null); }}>Cancel</button>
              </>
            )}
          </div>
        </DialogComponent>
      )}
    </section>
  );
}
