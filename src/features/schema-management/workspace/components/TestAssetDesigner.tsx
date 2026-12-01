import { useEffect, useMemo, useState } from 'react';
import { DialogComponent } from '@syncfusion/ej2-react-popups';
import { GridComponent, ColumnDirective, ColumnsDirective, Inject, Page, Resize, RowDD, Toolbar } from '@syncfusion/ej2-react-grids';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { saveTestAssets } from '../api/testAssetDesignerApi';
import { disabledState, enabledState } from '../packageManagement';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';
import type { TestAssetEditorState, TestAssetModel, TestAssetSaveResponse } from '../models';

function applyResponse(current: TestAssetEditorState, response: TestAssetSaveResponse): TestAssetEditorState {
  return response.serverErrors.length > 0
    ? { ...current, serverErrors: response.serverErrors }
    : { ...current, definition: response.definition, packageState: response.packageState, serverErrors: response.serverErrors, dirty: false };
}

function createAsset(order: number): TestAssetModel {
  return { id: `asset-${Date.now()}`, sampleFileName: '', expectedClassification: '', expectedSchema: '', expectedFields: [], expectedJson: '{}', isPlaceholder: false, displayOrder: order };
}

export function TestAssetDesigner({ state: initialState, onStateChange }: { state: TestAssetEditorState; onStateChange?: (state: TestAssetEditorState) => void }) {
  const [state, setState] = useState(initialState);
  const [activeTab, setActiveTab] = useState<'designer' | 'json'>('designer');
  const [dialogMode, setDialogMode] = useState<'add' | 'edit' | 'delete' | null>(null);
  const [draft, setDraft] = useState<TestAssetModel | null>(null);

  useEffect(() => setState(initialState), [initialState]);
  const policy = getPackageGovernancePolicy(state.permissions);
  const assets = useMemo(() => [...state.definition.assets].sort((a, b) => a.displayOrder - b.displayOrder), [state.definition.assets]);

  function emit(next: TestAssetEditorState) { setState(next); onStateChange?.(next); }
  function saveDraft() { if (!draft) return; const next = dialogMode === 'edit' ? assets.map((item) => (item.id === draft.id ? draft : item)) : [...assets, draft]; emit({ ...state, definition: { ...state.definition, assets: next.map((item, index) => ({ ...item, displayOrder: index + 1 })) }, dirty: true }); setDialogMode(null); setDraft(null); }
  function deleteAsset() { if (!draft) return; emit({ ...state, definition: { ...state.definition, assets: assets.filter((item) => item.id !== draft.id).map((item, index) => ({ ...item, displayOrder: index + 1 })) }, dirty: true }); setDialogMode(null); setDraft(null); }
  async function save() { emit(applyResponse(state, await saveTestAssets({ packageId: state.packageId, definition: state.definition }))); }

  return (<section aria-label="Test Asset Designer">
    {policy.banners.map((banner) => <div key={banner.label} role="status" aria-label={banner.label}>{banner.message}</div>)}
    {assets.some((asset) => asset.isPlaceholder) && <div role="status" aria-label="Placeholder Badge">Placeholder Badge</div>}
    <p aria-label="Package State">{state.packageState}</p>
    <div className="toolbar" aria-label="Test Asset Toolbar">
      <button type="button" onClick={() => { setDialogMode('add'); setDraft(createAsset(assets.length + 1)); }} disabled={!policy.isEditable}>Add Asset</button>
      <button type="button" onClick={() => void save()} disabled={!policy.allowedActions.includes('save')}>Save</button>
      <button type="button" onClick={() => emit({ ...state, packageState: disabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('archive')}>Disable</button>
      <button type="button" onClick={() => emit({ ...state, packageState: enabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('restore')}>Enable</button>
      <button type="button" onClick={() => setActiveTab(activeTab === 'designer' ? 'json' : 'designer')}>Toggle JSON View</button>
    </div>
    {state.serverErrors.length > 0 && <section role="alert" aria-label="Test Asset Validation Area"><ul>{state.serverErrors.map((error, index) => <li key={index}>{error.message}</li>)}</ul></section>}
    <TabComponent selectedItem={activeTab === 'designer' ? 0 : 1} selecting={(args) => setActiveTab(args.selectingIndex === 0 ? 'designer' : 'json')}>
      <TabItemsDirective>
        <TabItemDirective header={{ text: 'Designer' }} content={() => (<GridComponent dataSource={assets}><ColumnsDirective>
          <ColumnDirective headerText="Sample File Name" field="sampleFileName" />
          <ColumnDirective headerText="Expected Classification" field="expectedClassification" />
          <ColumnDirective headerText="Expected Schema" field="expectedSchema" />
          <ColumnDirective headerText="Placeholder Status" template={(asset: TestAssetModel) => <span aria-label={asset.isPlaceholder ? 'Placeholder Badge' : 'Placeholder Not Set'}>{asset.isPlaceholder ? 'Placeholder Badge' : '—'}</span>} />
          <ColumnDirective headerText="Actions" template={() => <span>Actions</span>} />
        </ColumnsDirective><Inject services={[Page, Resize, RowDD, Toolbar]} /></GridComponent>)} />
        <TabItemDirective header={{ text: 'JSON' }} content={() => <pre aria-label="Test Asset JSON View">{JSON.stringify(state.definition, null, 2)}</pre>} />
      </TabItemsDirective>
    </TabComponent>
    {dialogMode && draft && <DialogComponent visible isModal aria-label={dialogMode === 'delete' ? 'Delete Test Asset Dialog' : 'Add Test Asset Dialog'}>
      {dialogMode !== 'delete' && <div>
        <label htmlFor="sample-file-name">Sample File Name</label><input id="sample-file-name" aria-label="Sample File Name" value={draft.sampleFileName} onChange={(event) => setDraft({ ...draft, sampleFileName: event.target.value })} />
        <label htmlFor="expected-classification">Expected Classification</label><input id="expected-classification" aria-label="Expected Classification" value={draft.expectedClassification} onChange={(event) => setDraft({ ...draft, expectedClassification: event.target.value })} />
        <label htmlFor="expected-schema">Expected Schema</label><input id="expected-schema" aria-label="Expected Schema" value={draft.expectedSchema} onChange={(event) => setDraft({ ...draft, expectedSchema: event.target.value })} />
        <label htmlFor="placeholder">Placeholder Label</label><input id="placeholder" aria-label="Placeholder Label" type="checkbox" checked={draft.isPlaceholder} onChange={(event) => setDraft({ ...draft, isPlaceholder: event.target.checked })} />
      </div>}
      {dialogMode === 'delete' && <p>Delete this test asset?</p>}
      <button type="button" onClick={dialogMode === 'delete' ? deleteAsset : saveDraft}>Save</button>
    </DialogComponent>}
  </section>);
}
