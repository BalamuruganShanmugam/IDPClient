import type { ReviewWorkspaceExtractionFieldDto } from '../models';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';

export function buildFieldId(field: ReviewWorkspaceExtractionFieldDto) {
  return `${field.fieldName}-${field.pageNumber}-${field.source ?? 'field'}`;
}

export function buildSelectedFieldState(field: ReviewWorkspaceExtractionFieldDto): SelectedFieldState {
  return {
    fieldId: buildFieldId(field),
    fieldName: field.fieldName,
    fieldValue: field.fieldValue,
    confidence: field.confidence,
    pageNumber: field.pageNumber,
    validationStatus: field.validationStatus,
    source: field.source,
    boundingBoxReference: field.boundingBoxReference,
    locationMetadata: field.locationMetadata ?? null,
  };
}

export function maintainSelection(current: SelectedFieldState | null, fields: ReviewWorkspaceExtractionFieldDto[]) {
  if (fields.length === 0) {
    return null;
  }

  if (!current) {
    return buildSelectedFieldState(fields[0]);
  }

  const matchedField = fields.find((field) => buildFieldId(field) === current.fieldId);

  return matchedField ? buildSelectedFieldState(matchedField) : buildSelectedFieldState(fields[0]);
}

export function clearSelection() {
  return null;
}
