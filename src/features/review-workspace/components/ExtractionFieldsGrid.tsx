import { CardComponent, ColumnDirective, ColumnsDirective, Filter, GridComponent, Inject, Resize, Search, Selection, Sort, Toolbar } from './syncfusion';
import type { ReviewWorkspaceExtractionFieldDto } from '../models';
import { buildFieldId, buildSelectedFieldState } from '../services/FieldSelectionService';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';

type EditableFieldRow = {
  fieldId?: string;
  fieldName: string;
  fieldValue: string;
  dirty?: boolean;
  error?: string;
};

type ExtractionFieldsGridProps = {
  fields: ReviewWorkspaceExtractionFieldDto[];
  selectedFieldId?: string | null;
  onFieldSelected?: (selectedField: SelectedFieldState) => void;
  /**
   * S-004R (WP-CS004R-08): optional editing props — additive, default off.
   * When `editable` is false/absent the grid renders exactly as before (protected behavior).
   */
  editable?: boolean;
  dirtyFieldIds?: string[];
  fieldErrors?: Record<string, string>;
  onFieldValueChange?: (row: { fieldId: string; fieldName: string; fieldValue: string | null }) => void;
  onSaveDraft?: () => void;
  saving?: boolean;
};

export function ExtractionFieldsGrid({
  fields,
  selectedFieldId,
  onFieldSelected,
  editable = false,
  dirtyFieldIds = [],
  fieldErrors = {},
  onFieldValueChange,
  onSaveDraft,
  saving = false,
}: ExtractionFieldsGridProps) {
  const rowSelected = (args: unknown) => {
    const row = (args as { data?: ReviewWorkspaceExtractionFieldDto | ReviewWorkspaceExtractionFieldDto[]; rowData?: ReviewWorkspaceExtractionFieldDto }).data ?? (args as { rowData?: ReviewWorkspaceExtractionFieldDto }).rowData;
    const selected = Array.isArray(row) ? row[0] : row;

    if (selected) {
      onFieldSelected?.(buildSelectedFieldState(selected));
    }
  };

  const dirtySet = new Set(dirtyFieldIds);

  return (
    <CardComponent>
      <div className="review-workspace__section-header">
        <h2>Extraction Fields</h2>
        <span className="muted">
          {editable
            ? 'Edit values and save a draft. Changes are kept if a save fails.'
            : 'Read-only search, filter, and sort enabled.'}
        </span>
      </div>
      {editable && onSaveDraft ? (
        <div className="review-workspace__draft-bar">
          <button
            type="button"
            className="review-workspace__save-draft"
            disabled={saving || dirtySet.size === 0}
            onClick={() => onSaveDraft()}
          >
            {saving ? 'Saving…' : 'Save Draft'}
          </button>
        </div>
      ) : null}
      <GridComponent id="extraction-fields-grid"
        dataSource={fields}
        allowSorting
        allowFiltering
        allowPaging={false}
        allowResizing
        selectionSettings={{ mode: 'Row', type: 'Single' }}
        rowSelected={rowSelected}
        toolbar={editable ? ['Search'] : ['Search']}
        searchSettings={{ fields: ['fieldName', 'fieldValue'] }}
        gridLines="Both"
        height="auto"
      >
        <ColumnsDirective>
          <ColumnDirective field="fieldName" headerText="Field Name" width="220" template={(field: ReviewWorkspaceExtractionFieldDto) => <span className={buildFieldId(field) === selectedFieldId ? 'review-workspace__field-label review-workspace__field-label--active' : 'review-workspace__field-label'}>{field.fieldName}</span>} />
          <ColumnDirective
            field="fieldValue"
            headerText="Field Value"
            width="260"
            template={(field: ReviewWorkspaceExtractionFieldDto & EditableFieldRow) => {
              const rowId = field.fieldId ?? buildFieldId(field);
              const isDirty = dirtySet.has(rowId);
              const error = fieldErrors[rowId] ?? fieldErrors[field.fieldName];
              return editable ? (
                <span className={isDirty ? 'review-workspace__field-value review-workspace__field-value--dirty' : 'review-workspace__field-value'}>
                  <input
                    aria-label={`${field.fieldName} value`}
                    value={field.fieldValue ?? ''}
                    disabled={saving}
                    aria-invalid={Boolean(error)}
                    onChange={(e) =>
                      onFieldValueChange?.({
                        fieldId: rowId,
                        fieldName: field.fieldName,
                        fieldValue: e.target.value,
                      })
                    }
                  />
                  {error ? (
                    <span className="review-workspace__field-error" role="alert">{error}</span>
                  ) : null}
                </span>
              ) : (
                <span>{field.fieldValue}</span>
              );
            }}
          />
          <ColumnDirective field="confidence" headerText="Confidence" width="130" textAlign="Center" template={(field: ReviewWorkspaceExtractionFieldDto) => <span className={`review-workspace__confidence-chip review-workspace__confidence-chip--${field.confidence >= 90 ? 'high' : field.confidence >= 70 ? 'medium' : 'low'}`}>{field.confidence}%</span>} />
          <ColumnDirective field="pageNumber" headerText="Page Number" width="130" textAlign="Center" />
          <ColumnDirective field="validationStatus" headerText="Validation Status" width="160" template={(field: ReviewWorkspaceExtractionFieldDto) => <span className={`review-workspace__validation-chip review-workspace__validation-chip--${field.validationStatus.toLowerCase()}`}>{field.validationStatus}</span>} />
        </ColumnsDirective>
        <Inject services={[Sort, Filter, Search, Resize, Toolbar, Selection]} />
      </GridComponent>
    </CardComponent>
  );
}