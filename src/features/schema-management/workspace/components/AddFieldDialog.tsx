import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { Dispatch, SetStateAction } from 'react';
import { generateDisplayName, inferFieldType } from '../fieldDefaults';
import {
  FIELD_TYPE_LABELS,
  SIMPLE_TYPES,
  canAllowMultipleItems,
  defaultChildrenFor,
  fieldTypeOptions,
  isContainerType,
  type ChildFormRow,
  type FieldContext,
  type FieldFormState,
} from '../schemaFieldModel';

/**
 * The "Add Field" dialog (FR-7D.1, ABBYY Vantage field model). State and handlers stay in the editor; this only renders the form.
 * `context` says where the new field goes: the top level, a group, or a table (where it becomes a column).
 */
export function AddFieldDialog({ newField, setNewField, typeOverridden, setTypeOverridden, onAdd, onCancel, context = 'top', parentName = '' }: {
  newField: FieldFormState;
  setNewField: Dispatch<SetStateAction<FieldFormState>>;
  typeOverridden: boolean;
  setTypeOverridden: (value: boolean) => void;
  onAdd: () => void;
  onCancel: () => void;
  context?: FieldContext;
  parentName?: string;
}) {
  const title = context === 'column' ? `Add column to ${parentName}` : context === 'group' ? `Add field to ${parentName}` : 'Add Field';
  const isTable = newField.type === 'table';
  const container = isContainerType(newField.type);
  const childNoun = isTable ? 'column' : 'field';

  // A new type brings its starting columns, until the person edits the list themselves.
  function withType(current: FieldFormState, type: string): FieldFormState {
    const next = { ...current, type };
    if (!isContainerType(type)) return { ...next, children: [], childrenEdited: false };
    if (type === 'table') next.multipleItems = false;
    if (!current.childrenEdited || current.children.length === 0) next.children = defaultChildrenFor(type, current.name);
    return next;
  }

  function onNameChange(name: string) {
    setNewField((current) => {
      const renamed = { ...current, name };
      if (typeOverridden) return renamed;
      const inferred = inferFieldType(name);
      // A column is always a simple field, so a name such as "Items" does not turn a column into a table.
      const type = context === 'column' && isContainerType(inferred) ? 'string' : inferred;
      return withType(renamed, type);
    });
  }

  function updateChild(index: number, patch: Partial<ChildFormRow>) {
    setNewField((current) => ({ ...current, childrenEdited: true, children: current.children.map((row, i) => (i === index ? { ...row, ...patch } : row)) }));
  }

  function removeChild(index: number) {
    setNewField((current) => ({ ...current, childrenEdited: true, children: current.children.filter((_, i) => i !== index) }));
  }

  function addChild() {
    setNewField((current) => ({ ...current, childrenEdited: true, children: [...current.children, { name: `${isTable ? 'Column' : 'Field'}${current.children.length + 1}`, type: 'string', required: false }] }));
  }

  return (
    <section role="dialog" aria-modal="true" aria-label={`${title} dialog`} className="schema-editor__confirm" style={{ maxWidth: 680, width: '100%' }}>
      <h2>{title}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>{context === 'column' ? 'Column Name *' : 'Field Name *'}</span>
          <input aria-label="Field Name" value={newField.name} onChange={(event) => onNameChange(event.target.value)} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>Display Name</span>
          <input
            aria-label="Display Name"
            value={newField.displayName}
            placeholder={generateDisplayName(newField.name)}
            maxLength={100}
            onChange={(event) => setNewField((current) => ({ ...current, displayName: event.target.value }))}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>Field Type *</span>
          <select
            aria-label="Field Type"
            value={newField.type}
            onChange={(event) => { setTypeOverridden(true); setNewField((current) => withType(current, event.target.value)); }}
          >
            {fieldTypeOptions(context).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              aria-label="Required"
              checked={newField.required}
              onChange={(event) => setNewField((current) => ({ ...current, required: event.target.checked }))}
            />
            <span>Required</span>
          </label>
          {canAllowMultipleItems(newField.type, context) ? (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }} title={container ? 'The whole group repeats, for example one group per account.' : 'The field can hold several values, for example several PO numbers.'}>
              <input
                type="checkbox"
                aria-label="Allow multiple items"
                checked={newField.multipleItems}
                onChange={(event) => setNewField((current) => ({ ...current, multipleItems: event.target.checked }))}
              />
              <span>Allow multiple items</span>
            </label>
          ) : (
            <span className="note" style={{ fontSize: 12 }}>{context === 'column' ? 'Each cell holds one value.' : 'Table rows always repeat.'}</span>
          )}
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, gridColumn: '1 / span 2' }}>
          <span>Description</span>
          <input
            aria-label="Description"
            value={newField.description}
            onChange={(event) => setNewField((current) => ({ ...current, description: event.target.value }))}
          />
        </label>
      </div>

      {container && (
        <fieldset aria-label={isTable ? 'Table columns' : 'Group fields'} style={{ marginTop: 16, border: '1px solid #e5e7eb', borderRadius: 6, padding: 12 }}>
          <legend>{isTable ? 'Columns' : 'Fields'}</legend>
          {newField.children.length === 0 && <p className="note">Add at least one {childNoun}.</p>}
          {newField.children.map((row, index) => (
            <div key={index} style={{ display: 'grid', gridTemplateColumns: '2fr 1.4fr auto auto', gap: 8, alignItems: 'center', marginBottom: 6 }}>
              <input aria-label={`${isTable ? 'Column' : 'Field'} ${index + 1} name`} value={row.name} onChange={(event) => updateChild(index, { name: event.target.value })} />
              <select aria-label={`${isTable ? 'Column' : 'Field'} ${index + 1} type`} value={row.type} onChange={(event) => updateChild(index, { type: event.target.value })}>
                {SIMPLE_TYPES.map((type) => <option key={type} value={type}>{FIELD_TYPE_LABELS[type]}</option>)}
              </select>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input type="checkbox" aria-label={`${isTable ? 'Column' : 'Field'} ${index + 1} required`} checked={row.required} onChange={(event) => updateChild(index, { required: event.target.checked })} />
                <span>Required</span>
              </label>
              <ButtonComponent type="button" cssClass="e-flat" onClick={() => removeChild(index)} aria-label={`Remove ${isTable ? 'column' : 'field'} ${index + 1}`}>Remove</ButtonComponent>
            </div>
          ))}
          <ButtonComponent type="button" cssClass="e-outline" onClick={addChild}>{isTable ? 'Add column' : 'Add field'}</ButtonComponent>
          {!isTable && <p className="note" style={{ fontSize: 12 }}>Tables and groups can be added inside this group after it is created.</p>}
        </fieldset>
      )}

      <div className="schema-editor__confirm-actions" style={{ marginTop: 16 }}>
        <ButtonComponent type="button" cssClass="e-primary" onClick={onAdd}>Add</ButtonComponent>
        <ButtonComponent type="button" onClick={onCancel}>Cancel</ButtonComponent>
      </div>
    </section>
  );
}
