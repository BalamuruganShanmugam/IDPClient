import { useEffect, useMemo, useState } from 'react';
import { DialogComponent } from '@syncfusion/ej2-react-popups';
import { GridComponent, ColumnDirective, ColumnsDirective, Inject, Page, Resize, RowDD, Toolbar } from '@syncfusion/ej2-react-grids';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { saveMappingDefinition } from '../api/mappingDesignerApi';
import { disabledState, enabledState } from '../packageManagement';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';
import type { MappingDesignerState, MappingRuleModel, MappingSaveResponse } from '../models';

function applyResponse(current: MappingDesignerState, response: MappingSaveResponse): MappingDesignerState {
  return response.serverErrors.length > 0
    ? { ...current, serverErrors: response.serverErrors, serverWarnings: response.serverWarnings }
    : { ...current, definition: response.definition, packageState: response.packageState, serverWarnings: response.serverWarnings, serverErrors: response.serverErrors, dirty: false };
}

function createMapping(order: number): MappingRuleModel {
  return { id: `mapping-${Date.now()}`, sourceField: '', destinationField: '', transform: 'Direct', transformConfiguration: '', warning: '', displayOrder: order };
}

export function MappingRegistryDesigner({ state: initialState, onStateChange }: { state: MappingDesignerState; onStateChange?: (state: MappingDesignerState) => void }) {
  const [state, setState] = useState(initialState);
  const [activeTab, setActiveTab] = useState<'designer' | 'json'>('designer');
  const [dialogMode, setDialogMode] = useState<'add' | 'edit' | 'delete' | null>(null);
  const [draft, setDraft] = useState<MappingRuleModel | null>(null);

  useEffect(() => setState(initialState), [initialState]);

  const policy = getPackageGovernancePolicy(state.permissions);
  const mappings = useMemo(() => [...state.definition.mappings].sort((left, right) => left.displayOrder - right.displayOrder), [state.definition.mappings]);

  function emit(next: MappingDesignerState) {
    setState(next);
    onStateChange?.(next);
  }

  function saveDraft() {
    if (!draft) return;
    const next = dialogMode === 'edit'
      ? mappings.map((item) => (item.id === draft.id ? draft : item))
      : [...mappings, draft];
    emit({ ...state, definition: { ...state.definition, mappings: next.map((item, index) => ({ ...item, displayOrder: index + 1 })) }, dirty: true });
    setDialogMode(null);
    setDraft(null);
  }

  function deleteMapping() {
    if (!draft) return;
    const next = mappings.filter((item) => item.id !== draft.id).map((item, index) => ({ ...item, displayOrder: index + 1 }));
    emit({ ...state, definition: { ...state.definition, mappings: next }, dirty: true });
    setDialogMode(null);
    setDraft(null);
  }

  async function save() {
    const response = await saveMappingDefinition({ packageId: state.packageId, definition: state.definition });
    emit(applyResponse(state, response));
  }

  return (
    <section aria-label="Mapping Registry Designer">
      {policy.banners.map((banner) => <div key={banner.label} role="status" aria-label={banner.label}>{banner.message}</div>)}
      <p aria-label="Package State">{state.packageState}</p>
      <div className="toolbar" aria-label="Mapping Designer Toolbar">
        <button type="button" onClick={() => { setDialogMode('add'); setDraft(createMapping(mappings.length + 1)); }} disabled={!policy.isEditable}>Add Mapping</button>
        <button type="button" onClick={() => void save()} disabled={!policy.allowedActions.includes('save')}>Save</button>
        <button type="button" onClick={() => emit({ ...state, packageState: disabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('archive')}>Disable</button>
        <button type="button" onClick={() => emit({ ...state, packageState: enabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('restore')}>Enable</button>
        <button type="button" onClick={() => setActiveTab(activeTab === 'designer' ? 'json' : 'designer')}>Toggle JSON View</button>
      </div>
      {state.serverWarnings.length > 0 && <section role="status" aria-label="Mapping Warning Banner"><ul>{state.serverWarnings.map((warning, index) => <li key={index}>{warning.message}</li>)}</ul></section>}
      {state.serverErrors.length > 0 && <section role="alert" aria-label="Mapping Validation Area"><ul>{state.serverErrors.map((error, index) => <li key={index}>{error.message}</li>)}</ul></section>}
      <TabComponent selectedItem={activeTab === 'designer' ? 0 : 1} selecting={(args) => setActiveTab(args.selectingIndex === 0 ? 'designer' : 'json')}>
        <TabItemsDirective>
          <TabItemDirective header={{ text: 'Designer' }} content={() => (
            <GridComponent dataSource={mappings} allowPaging allowSorting allowResizing>
              <ColumnsDirective>
                <ColumnDirective headerText="Source Field" field="sourceField" />
                <ColumnDirective headerText="Destination Field" field="destinationField" />
                <ColumnDirective headerText="Transform" field="transform" />
                <ColumnDirective headerText="Transform Configuration" field="transformConfiguration" />
                <ColumnDirective headerText="Warning Status" field="warning" />
                <ColumnDirective headerText="Actions" template={() => <span>Actions</span>} />
              </ColumnsDirective>
              <Inject services={[Page, Resize, RowDD, Toolbar]} />
            </GridComponent>
          )} />
          <TabItemDirective header={{ text: 'JSON' }} content={() => <pre aria-label="Mapping JSON View">{JSON.stringify(state.definition, null, 2)}</pre>} />
        </TabItemsDirective>
      </TabComponent>

      {dialogMode && draft && (
        <DialogComponent visible isModal aria-label={dialogMode === 'delete' ? 'Delete Mapping Dialog' : 'Add Mapping Dialog'}>
          {dialogMode !== 'delete' && (
            <div>
              <label htmlFor="source-field">Source Field</label>
              <input id="source-field" aria-label="Source Field" value={draft.sourceField} onChange={(event) => setDraft({ ...draft, sourceField: event.target.value })} />
              <label htmlFor="destination-field">Destination Field</label>
              <input id="destination-field" aria-label="Destination Field" value={draft.destinationField} onChange={(event) => setDraft({ ...draft, destinationField: event.target.value })} />
              <label htmlFor="transform">Transform</label>
              <select id="transform" aria-label="Transform" value={draft.transform} onChange={(event) => setDraft({ ...draft, transform: event.target.value as MappingRuleModel['transform'] })}>
                <option>Direct</option>
                <option>Concatenate</option>
                <option>Split</option>
                <option>FormatDate</option>
                <option>FormatNumber</option>
                <option>Lookup</option>
                <option>CustomExpression</option>
              </select>
            </div>
          )}
          {dialogMode === 'delete' && <p>Delete this mapping?</p>}
          <button type="button" onClick={dialogMode === 'delete' ? deleteMapping : saveDraft}>Save</button>
        </DialogComponent>
      )}
    </section>
  );
}
