// S-004R compat layer (WP-CS004R-03): selection by fieldId preferred over the synthetic id.
// Single source of truth for building selection state; the triplicated mapper in
// FieldSelectionService/reviewWorkspaceSelectionSlice/ReviewWorkspacePage is consolidated here.
// New code imports from this module; the legacy call sites keep their own entry points (protected).

import type { ReviewWorkspaceExtractionFieldDto } from '../models';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';
import type { ExtractionField } from '../types/review';

/** Synthetic id: fieldName-pageNumber-source (legacy rule, unchanged). */
export function buildSyntheticFieldId(
  field: Pick<ReviewWorkspaceExtractionFieldDto, 'fieldName' | 'pageNumber' | 'source'>,
): string {
  return `${field.fieldName}-${field.pageNumber}-${field.source ?? 'field'}`;
}

/**
 * Find a field by an id that may be a real fieldId (review DTOs) or a legacy synthetic id.
 * Real fieldId wins when both a `fieldId` and a matching synthetic id exist.
 */
export function findFieldById<
  T extends { fieldId?: string; fieldName: string; pageNumber: number | null; source?: string },
>(fields: T[], fieldId: string | null | undefined): T | undefined {
  if (!fieldId) return undefined;
  const byRealId = fields.find((f) => f.fieldId === fieldId);
  if (byRealId) return byRealId;
  return fields.find((f) => buildSyntheticFieldId(f as Pick<ReviewWorkspaceExtractionFieldDto, 'fieldName' | 'pageNumber' | 'source'>) === fieldId);
}

/** View-model normalization shared by legacy and review paths. */
export function toSelectedFieldState(
  field: Partial<Omit<ExtractionField, 'fieldId' | 'pageNumber' | 'source' | 'locationMetadata'>> & {
    fieldId?: string;
    pageNumber?: number | null;
    source?: string;
    locationMetadata?: ExtractionField['locationMetadata'] | null;
  },
): SelectedFieldState {
  return {
    fieldId: field.fieldId ?? buildSyntheticFieldId(field as ReviewWorkspaceExtractionFieldDto),
    fieldName: field.fieldName ?? '',
    fieldValue: field.fieldValue ?? '',
    pageNumber: field.pageNumber ?? 0,
    confidence: field.confidence ?? 0,
    ...(field.source === undefined ? {} : { source: field.source }),
    validationStatus: field.validationStatus as SelectedFieldState['validationStatus'],
    ...(field.locationMetadata == null ? {} : { locationMetadata: field.locationMetadata as SelectedFieldState['locationMetadata'] }),
  };
}