// S-004R Phase 1 (contract normalization): canonical status vocabulary.
// Rules (per remediation): API payloads use CANONICAL values (ReviewRequired, InReview);
// display labels are UI mappings ONLY ("Review Required", "In Review"); display text is
// never used as a system enum value.
//
// Canonical vocabulary:
//   Processing/document statuses: Queued | Processing | Completed | Failed | ReviewRequired
//   Review statuses (S-004R §21.3): NeedsReview | InReview | Approved | Rejected

export const DOCUMENT_STATUSES = ['Queued', 'Processing', 'Completed', 'Failed', 'ReviewRequired'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const REVIEW_STATUSES = ['NeedsReview', 'InReview', 'Approved', 'Rejected'] as const;
export type ReviewStatusName = (typeof REVIEW_STATUSES)[number];

/** compact('Review Required') === compact('ReviewRequired') === 'reviewrequired' */
const compact = (value: unknown) => (typeof value === 'string' ? value.replace(/[^a-z]/gi, '').toLowerCase() : '');

const DOCUMENT_STATUS_BY_COMPACT: Record<string, DocumentStatus> = {
  queued: 'Queued',
  uploaded: 'Queued',
  registered: 'Queued',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
  reviewrequired: 'ReviewRequired',
  needsreview: 'ReviewRequired',
  inreview: 'ReviewRequired',
  approved: 'ReviewRequired',
  ready: 'ReviewRequired',
  rejected: 'ReviewRequired',
};

/**
 * Normalize any inbound status spelling (API or legacy) onto the canonical vocabulary.
 * Unknown values map to 'Processing' (the pre-existing tolerant default in toLifecycleState).
 */
export function toCanonicalDocumentStatus(status: unknown): DocumentStatus {
  return DOCUMENT_STATUS_BY_COMPACT[compact(status)] ?? 'Processing';
}

/** Display labels are UI mappings ONLY (never system values). */
export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  Queued: 'Queued',
  Processing: 'Processing',
  Completed: 'Completed',
  Failed: 'Failed',
  ReviewRequired: 'Review Required',
};

export function documentStatusLabel(status: DocumentStatus): string {
  return DOCUMENT_STATUS_LABELS[status] ?? status;
}

export const REVIEW_STATUS_LABELS: Record<ReviewStatusName, string> = {
  NeedsReview: 'Needs Review',
  InReview: 'In Review',
  Approved: 'Completed',
  Rejected: 'Rejected',
};

export function reviewStatusLabel(status: ReviewStatusName): string {
  return REVIEW_STATUS_LABELS[status] ?? status;
}