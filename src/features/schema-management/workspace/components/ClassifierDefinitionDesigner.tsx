import { useEffect, useMemo, useState } from 'react';
import { DialogComponent } from '@syncfusion/ej2-react-popups';
import { GridComponent, ColumnDirective, ColumnsDirective, Inject, Page, Resize, RowDD, Toolbar } from '@syncfusion/ej2-react-grids';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { saveClassifierDefinition } from '../api/classifierDesignerApi';
import { disabledState, enabledState } from '../packageManagement';
import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';
import type {
  ClassifierDesignerState,
  ClassifierDefinitionModel,
  ClassifierKeywordModel,
  ClassifierRegexPatternModel,
  ClassifierExamplePhraseModel,
  ClassifierSaveResponse,
} from '../models';

function keywordLabel(keyword: ClassifierKeywordModel) {
  return `${keyword.keyword} (${keyword.weight})`;
}

function applyResponse(current: ClassifierDesignerState, response: ClassifierSaveResponse): ClassifierDesignerState {
  return response.serverErrors.length > 0
    ? { ...current, serverErrors: response.serverErrors }
    : { ...current, definition: response.definition, packageState: response.packageState, serverErrors: response.serverErrors, dirty: false };
}

function createKeyword(order: number): ClassifierKeywordModel {
  return { id: `keyword-${Date.now()}`, keyword: '', weight: 1, displayOrder: order };
}

function createRegex(order: number): ClassifierRegexPatternModel {
  return { id: `regex-${Date.now()}`, pattern: '', description: '', displayOrder: order };
}

function createPhrase(order: number): ClassifierExamplePhraseModel {
  return { id: `phrase-${Date.now()}`, phrase: '', displayOrder: order };
}

export function ClassifierDefinitionDesigner({ state: initialState, onStateChange }: { state: ClassifierDesignerState; onStateChange?: (state: ClassifierDesignerState) => void }) {
  const [state, setState] = useState(initialState);
  const policy = getPackageGovernancePolicy(state.permissions);
  const [activeTab, setActiveTab] = useState<'designer' | 'json'>('designer');
  const [dialogMode, setDialogMode] = useState<'keyword' | 'regex' | 'phrase' | null>(null);
  const [draft, setDraft] = useState<ClassifierKeywordModel | ClassifierRegexPatternModel | ClassifierExamplePhraseModel | null>(null);

  useEffect(() => setState(initialState), [initialState]);

  const keywords = useMemo(() => [...state.definition.keywords].sort((left, right) => left.displayOrder - right.displayOrder), [state.definition.keywords]);
  const regexPatterns = useMemo(() => [...state.definition.regexPatterns].sort((left, right) => left.displayOrder - right.displayOrder), [state.definition.regexPatterns]);
  const phrases = useMemo(() => [...state.definition.examplePhrases].sort((left, right) => left.displayOrder - right.displayOrder), [state.definition.examplePhrases]);

  function emit(next: ClassifierDesignerState) {
    setState(next);
    onStateChange?.(next);
  }

  function saveCollection<T extends { id: string; displayOrder: number }>(next: T[], kind: 'keywords' | 'regexPatterns' | 'examplePhrases') {
    emit({ ...state, definition: { ...state.definition, [kind]: next.map((item, index) => ({ ...item, displayOrder: index + 1 })) }, dirty: true });
  }

  function moveItem<T extends { displayOrder: number }>(items: T[], index: number, direction: -1 | 1) {
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= items.length) return items;
    const next = [...items];
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
    return next;
  }

  function saveDraft() {
    if (!draft || !dialogMode) return;
    if (dialogMode === 'keyword') {
      const next = draft.id.startsWith('keyword-') && keywords.some((item) => item.id === draft.id)
        ? keywords.map((item) => (item.id === draft.id ? draft as ClassifierKeywordModel : item))
        : [...keywords, draft as ClassifierKeywordModel];
      saveCollection(next, 'keywords');
    }
    if (dialogMode === 'regex') {
      const next = draft.id.startsWith('regex-') && regexPatterns.some((item) => item.id === draft.id)
        ? regexPatterns.map((item) => (item.id === draft.id ? draft as ClassifierRegexPatternModel : item))
        : [...regexPatterns, draft as ClassifierRegexPatternModel];
      saveCollection(next, 'regexPatterns');
    }
    if (dialogMode === 'phrase') {
      const next = draft.id.startsWith('phrase-') && phrases.some((item) => item.id === draft.id)
        ? phrases.map((item) => (item.id === draft.id ? draft as ClassifierExamplePhraseModel : item))
        : [...phrases, draft as ClassifierExamplePhraseModel];
      saveCollection(next, 'examplePhrases');
    }
    setDialogMode(null);
    setDraft(null);
  }

  async function save() {
    const response = await saveClassifierDefinition({ packageId: state.packageId, definition: state.definition, threshold: state.definition.threshold });
    emit(applyResponse(state, response));
  }

  return (
    <section aria-label="Classifier Definition Designer">
      {policy.banners.map((banner) => <div key={banner.label} role="status" aria-label={banner.label}>{banner.message}</div>)}
      <p aria-label="Package State">{state.packageState}</p>
      <div className="toolbar" aria-label="Classifier Designer Toolbar">
        <button type="button" onClick={() => { setDialogMode('keyword'); setDraft(createKeyword(keywords.length + 1)); }} disabled={!policy.isEditable}>Add Keyword</button>
        <button type="button" onClick={() => { setDialogMode('regex'); setDraft(createRegex(regexPatterns.length + 1)); }} disabled={!policy.isEditable}>Add Regex Rule</button>
        <button type="button" onClick={() => { setDialogMode('phrase'); setDraft(createPhrase(phrases.length + 1)); }} disabled={!policy.isEditable}>Add Phrase</button>
        <button type="button" onClick={() => void save()} disabled={!policy.allowedActions.includes('save')}>Save</button>
        <button type="button" onClick={() => emit({ ...state, packageState: disabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('archive')}>Disable</button>
        <button type="button" onClick={() => emit({ ...state, packageState: enabledState(state.definition).packageState })} disabled={!policy.allowedActions.includes('restore')}>Enable</button>
        <button type="button" onClick={() => setActiveTab(activeTab === 'designer' ? 'json' : 'designer')}>Toggle JSON View</button>
      </div>
      {state.serverErrors.length > 0 && <section role="alert" aria-label="Classifier Validation Area"><ul>{state.serverErrors.map((error, index) => <li key={index}>{error.message}</li>)}</ul></section>}
      <TabComponent selectedItem={activeTab === 'designer' ? 0 : 1} selecting={(args) => setActiveTab(args.selectingIndex === 0 ? 'designer' : 'json')}>
        <TabItemsDirective>
          <TabItemDirective header={{ text: 'Designer' }} content={() => (
            <div>
              <GridComponent dataSource={keywords}><ColumnsDirective><ColumnDirective headerText="Keyword" field="keyword" /><ColumnDirective headerText="Weight" field="weight" /><ColumnDirective headerText="Actions" template={(keyword: ClassifierKeywordModel) => <span>{keywordLabel(keyword)}</span>} /></ColumnsDirective><Inject services={[Page, Resize, RowDD, Toolbar]} /></GridComponent>
              <GridComponent dataSource={regexPatterns}><ColumnsDirective><ColumnDirective headerText="Pattern" field="pattern" /><ColumnDirective headerText="Description" field="description" /></ColumnsDirective></GridComponent>
              <GridComponent dataSource={phrases}><ColumnsDirective><ColumnDirective headerText="Phrase" field="phrase" /></ColumnsDirective></GridComponent>
              <label htmlFor="threshold">Threshold</label>
              <input id="threshold" aria-label="Threshold" type="range" min={state.definition.threshold.minimum} max={state.definition.threshold.maximum} value={state.definition.threshold.defaultValue} readOnly />
              <label htmlFor="llm-enabled">LLM Escalation</label>
              <input id="llm-enabled" aria-label="LLM Escalation" type="checkbox" checked={state.definition.llmEscalation.enabled} readOnly />
              <label htmlFor="provider">Provider</label>
              <select id="provider" aria-label="Provider" value={state.definition.llmEscalation.provider} disabled>
                <option>Azure OpenAI</option>
                <option>OpenAI</option>
                <option>Custom</option>
              </select>
            </div>
          )} />
          <TabItemDirective header={{ text: 'JSON' }} content={() => <pre aria-label="Classifier JSON View">{JSON.stringify(state.definition, null, 2)}</pre>} />
        </TabItemsDirective>
      </TabComponent>
      {dialogMode && draft && (
        <DialogComponent visible isModal aria-label={dialogMode === 'keyword' ? 'Add Keyword Dialog' : dialogMode === 'regex' ? 'Add Regex Rule Dialog' : 'Add Phrase Dialog'}>
          {dialogMode === 'keyword' && (
            <div>
              <label htmlFor="keyword">Keyword</label>
              <input id="keyword" aria-label="Keyword" value={(draft as ClassifierKeywordModel).keyword} onChange={(event) => setDraft({ ...(draft as ClassifierKeywordModel), keyword: event.target.value })} />
              <label htmlFor="weight">Weight</label>
              <input id="weight" aria-label="Weight" type="number" value={(draft as ClassifierKeywordModel).weight} onChange={(event) => setDraft({ ...(draft as ClassifierKeywordModel), weight: Number(event.target.value) })} />
            </div>
          )}
          {dialogMode === 'regex' && (
            <div>
              <label htmlFor="pattern">Pattern</label>
              <input id="pattern" aria-label="Pattern" value={(draft as ClassifierRegexPatternModel).pattern} onChange={(event) => setDraft({ ...(draft as ClassifierRegexPatternModel), pattern: event.target.value })} />
              <label htmlFor="description">Description</label>
              <input id="description" aria-label="Description" value={(draft as ClassifierRegexPatternModel).description} onChange={(event) => setDraft({ ...(draft as ClassifierRegexPatternModel), description: event.target.value })} />
            </div>
          )}
          {dialogMode === 'phrase' && (
            <div>
              <label htmlFor="phrase">Phrase</label>
              <input id="phrase" aria-label="Phrase" value={(draft as ClassifierExamplePhraseModel).phrase} onChange={(event) => setDraft({ ...(draft as ClassifierExamplePhraseModel), phrase: event.target.value })} />
            </div>
          )}
          <button type="button" onClick={saveDraft}>Save</button>
        </DialogComponent>
      )}
    </section>
  );
}
