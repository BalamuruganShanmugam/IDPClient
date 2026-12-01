import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import type { Dispatch, SetStateAction } from 'react';
import { generateDisplayName, inferFieldType } from '../fieldDefaults';
import { FIELD_TYPES, FIELD_TYPE_LABELS, type FieldFormState } from '../schemaFieldModel';

/** The "Add Field" dialog. State and handlers stay in the editor; this only renders the form. */
export function AddFieldDialog({ newField, setNewField, typeOverridden, setTypeOverridden, onAdd, onCancel }: {
  newField: FieldFormState;
  setNewField: Dispatch<SetStateAction<FieldFormState>>;
  typeOverridden: boolean;
  setTypeOverridden: (value: boolean) => void;
  onAdd: () => void;
  onCancel: () => void;
}) {
  return (
    <section role="dialog" aria-modal="true" aria-label="Add Field dialog" className="schema-editor__confirm" style={{ maxWidth: 620, width: '100%' }}>
      <h2>Add Field</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>Field Name *</span>
          <input
            aria-label="Field Name"
            value={newField.name}
            onChange={(event) => setNewField((current) => ({ ...current, name: event.target.value, type: typeOverridden ? current.type : inferFieldType(event.target.value) }))}
          />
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
            onChange={(event) => { setTypeOverridden(true); setNewField((current) => ({ ...current, type: event.target.value as FieldFormState['type'] })); }}
          >
            {FIELD_TYPES.map((type) => <option key={type} value={type}>{FIELD_TYPE_LABELS[type]}</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 24 }}>
          <input
            type="checkbox"
            aria-label="Required"
            checked={newField.required}
            onChange={(event) => setNewField((current) => ({ ...current, required: event.target.checked }))}
          />
          <span>Required</span>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, gridColumn: '1 / span 2' }}>
          <span>Description</span>
          <input
            aria-label="Description"
            value={newField.description}
            onChange={(event) => setNewField((current) => ({ ...current, description: event.target.value }))}
          />
        </label>
      </div>
      <div className="schema-editor__confirm-actions" style={{ marginTop: 16 }}>
        <ButtonComponent type="button" cssClass="e-primary" onClick={onAdd}>Add</ButtonComponent>
        <ButtonComponent type="button" onClick={onCancel}>Cancel</ButtonComponent>
      </div>
    </section>
  );
}
