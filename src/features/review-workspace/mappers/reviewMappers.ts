// S-004R DTO-to-view-model mappers (WP-CS004R-02). §21.5 mapping rules.
// Enum labels: add spaces before capitals (NeedsReview -> "Needs Review").
// confidence 0..1 -> percent for display. Never parse rowVersion; never reuse after a mutation.

import { confidenceToPercent, documentConfidence, formatDocumentType, formatSchemaName, formatSchemaVersion } from '@/shared/metadata';
import { reviewReasonLabel, toFieldReviewStatus, type FieldReviewStatus } from '../fieldReview/fieldReview';
import type { ExtractionField, ReviewQueueItem, ReviewStatus } from '../types/review';

/** "NeedsReview" -> "Needs Review" */
export function enumLabel(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}

/** 0..1 confidence -> integer percent. Delegates to the shared metadata conversion (the only one). */
export function confidencePct(confidence: number): number {
  return confidenceToPercent(confidence) ?? 0;
}

export type ExtractionFieldViewModel = {
  fieldId: string;
  fieldName: string;
  fieldValue: string | null;
  confidencePct: number;
  confidenceBand: 'high' | 'medium' | 'low' | 'none';
  pageNumber: number | null;
  validationStatusLabel: string;
  reviewStatus: FieldReviewStatus;
  reviewReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  isDirty: boolean;
  originalValue: string | null;
  hasLocation: boolean;
  locationMetadata: ExtractionField['locationMetadata'];
  schemaPath: string | null;
  rowIndex: number | null;
  required: boolean;
  sourceLabel: string | null;
};

/** Bands per client spec §8.8: >=90 high, >=75 medium, else low; missing -> none. */
export function confidenceBand(confidence: number, missing: boolean): ExtractionFieldViewModel['confidenceBand'] {
  if (missing) return 'none';
  const pct = confidencePct(confidence);
  if (pct >= 90) return 'high';
  if (pct >= 70) return 'medium';
  return 'low';
}

export function toExtractionFieldViewModel(
  field: ExtractionField,
  dirtyOverrides: Record<string, string | null> = {},
): ExtractionFieldViewModel {
  const isDirty = field.fieldId in dirtyOverrides;
  return {
    fieldId: field.fieldId,
    fieldName: field.fieldName,
    fieldValue: isDirty ? dirtyOverrides[field.fieldId] : field.fieldValue,
    confidencePct: confidencePct(field.confidence),
    confidenceBand: confidenceBand(field.confidence, field.validationStatus === 'Missing'),
    pageNumber: field.pageNumber,
    validationStatusLabel: enumLabel(field.reviewState ?? field.validationStatus),
    reviewStatus: toFieldReviewStatus(field.reviewState ?? field.validationStatus),
    reviewReason: reviewReasonLabel(field.reviewReason),
    reviewedBy: field.reviewedBy ?? null,
    reviewedAt: field.reviewedAt ?? null,
    isDirty,
    // The server's original value when it sends one; otherwise the value as loaded (before local edits).
    originalValue: field.originalValue ?? field.fieldValue,
    hasLocation: field.locationMetadata !== null,
    locationMetadata: field.locationMetadata,
    schemaPath: field.schemaPath ?? null,
    rowIndex: field.rowIndex ?? null,
    required: field.required ?? false,
    sourceLabel: field.sourceLabel ?? null,
  };
}

export type ReviewQueueItemViewModel = {
  id: string;
  documentId?: string;
  /** Latest export status, joined from GET /exports. Only meaningful for Completed rows. */
  exportStatus?: string | null;
  name: string;
  reason: string;
  documentType: string;
  schemaName: string;
  schemaVersion: string;
  issues: number;
  /** Whole percent by the shared document rule; null when the server sent no confidence (shown as Not Available, never 0%). */
  confidencePct: number | null;
  /** Server values as sent (0..1), rendered by the shared ConfidenceText. null when absent. */
  classificationConfidenceRaw: number | null;
  extractionConfidenceRaw: number | null;
  /** "reviewed / total" when the server reports field counts. */
  reviewProgress: string | null;
  status: ReviewStatus;
  statusLabel: string;
  updatedAt: string;
  assignee: string | null;
  isLocked: boolean;
  /** Reserved for a later work package (S-005R validation summary). Always null here. */
  futureValidationSummary: null;
  /** Reserved for a later work package (S-005R confidence warning). Always null here. */
  futureConfidenceWarning: null;
};

/**
 * `documentConfidence` is the confidence the Documents grid shows for the same document (the repository is the single
 * source). The queue's own fields are used only when the document is not known to the repository list.
 */
export function toQueueItemViewModel(item: ReviewQueueItem, repositoryConfidence?: number | null): ReviewQueueItemViewModel {
  return {
    id: item.reviewId,
    documentId: item.documentId,
    name: item.documentName,
    reason: enumLabel(item.reviewReason),
    documentType: formatDocumentType(item.documentType),
    schemaName: formatSchemaName(item.schemaName),
    schemaVersion: formatSchemaVersion(item.schemaVersion),
    issues: item.issueCount,
    confidencePct: confidenceToPercent(repositoryConfidence ?? documentConfidence(item)),
    classificationConfidenceRaw: item.classificationConfidence ?? null,
    extractionConfidenceRaw: item.extractionConfidence ?? null,
    reviewProgress: typeof item.totalFields === 'number' && typeof item.reviewedFields === 'number' ? `${item.reviewedFields} / ${item.totalFields}` : null,
    status: item.reviewStatus,
    statusLabel: enumLabel(item.reviewStatus),
    updatedAt: item.updatedAt,
    assignee: item.assignedToName ?? item.assignedTo ?? null,
    isLocked: item.lockedBy !== undefined,
    futureValidationSummary: null,
    futureConfidenceWarning: null,
  };
}