// The only place that turns server metadata into display text (S-005R 15.2, 15.4).
// No lookup tables, no defaults other than the placeholders below, no inference.

import type { DocumentMetadata, FormattedDocumentMetadata } from './documentMetadata.types';

export const MISSING_TEXT = '—';
export const CONFIDENCE_NOT_AVAILABLE = 'Not Available';

/** Shown in an empty confidence threshold box: the field uses the review default threshold. */
export const THRESHOLD_DEFAULT_LABEL = 'Default';

function text(value: string | null | undefined, placeholder: string): string {
  if (typeof value !== 'string') return placeholder;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : placeholder;
}

export function formatDocumentType(value: string | null | undefined): string {
  return text(value, MISSING_TEXT);
}

export function formatSchemaName(value: string | null | undefined): string {
  return text(value, MISSING_TEXT);
}

export function formatSchemaVersion(value: string | null | undefined): string {
  return text(value, MISSING_TEXT);
}

export function formatLifecycleStatus(value: string | null | undefined): string {
  return text(value, MISSING_TEXT);
}

function isValidConfidence(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * The one conversion from server confidence to whole percent. null when missing; 0 is a real value.
 * The contract is 0.0 to 1.0, but some paths (for example a document just uploaded) report a value already in percent,
 * such as 98. A value above 1 is therefore read as percent, and the result never leaves 0 to 100.
 */
export function confidenceToPercent(value: number | null | undefined): number | null {
  if (!isValidConfidence(value)) return null;
  const percent = value > 1 ? value : value * 100;
  return Math.min(100, Math.max(0, Math.round(percent)));
}

/**
 * The single source of the document-level confidence, used by the Home page, the repository grid, the review queue,
 * the review workspace and the document page. It only ever returns a value the server sent, taken in this fixed order:
 * classification confidence, then overall `confidence`, then extraction confidence (also accepts the review summary's
 * `overallConfidence`). It never averages, recalculates or defaults: null (never 0) when the server sent nothing.
 */
export function resolveDocumentConfidence(classificationConfidence: unknown, confidence?: unknown, ...fallbacks: unknown[]): number | null {
  const found = [classificationConfidence, confidence, ...fallbacks].find((value) => isValidConfidence(value as number | null | undefined));
  return typeof found === 'number' ? found : null;
}

/** The same rule applied to a document object of any shape the API or the mocks use. */
export function documentConfidence(document: {
  classificationConfidence?: unknown;
  confidence?: unknown;
  extractionConfidence?: unknown;
  overallConfidence?: unknown;
} | null | undefined): number | null {
  if (!document) return null;
  return resolveDocumentConfidence(document.classificationConfidence, document.confidence, document.extractionConfidence, document.overallConfidence);
}

export function formatConfidence(value: number | null | undefined): string {
  const percent = confidenceToPercent(value);
  return percent === null ? CONFIDENCE_NOT_AVAILABLE : `${percent}%`;
}

export function confidenceAriaLabel(value: number | null | undefined): string {
  const percent = confidenceToPercent(value);
  return percent === null ? 'Classification confidence not available' : `Classification confidence ${percent} percent`;
}

export function formatDocumentMetadata(metadata: DocumentMetadata): FormattedDocumentMetadata {
  return {
    documentType: formatDocumentType(metadata.documentType),
    classificationConfidence: formatConfidence(metadata.classificationConfidence),
    schemaName: formatSchemaName(metadata.schemaName),
    schemaVersion: formatSchemaVersion(metadata.schemaVersion),
    lifecycleStatus: formatLifecycleStatus(metadata.lifecycleStatus),
  };
}
