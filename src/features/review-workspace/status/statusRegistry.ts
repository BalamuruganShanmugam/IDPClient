// S-004R-HARDENING-01 Phase 1+2: Central Status Mapping Registry — the SINGLE SOURCE OF TRUTH
// for lifecycle/review status vocabulary, canonical values, and display labels.
// Rule: system enum values are canonical (ReviewRequired, InReview, ExtractionProcessing);
// display labels are presentation mappings ONLY ("Review Required", "In Review",
// "Extraction Processing"); display text is NEVER used internally.
// This module is the only place spellings are resolved; consumers must not define their own.

// ---------------------------------------------------------------------------
// Canonical DocumentState vocabulary (Phase 1 inventory)
// ---------------------------------------------------------------------------
export const DOCUMENT_STATES = [
  'Registered', 'Queued', 'Processing',
  'ExtractionProcessing', 'ValidationProcessing',
  'ReviewRequired', 'InReview', 'Approved', 'Rejected', 'Failed',
] as const;
export type DocumentState = (typeof DOCUMENT_STATES)[number];

/** Canonical Review Domain statuses (S-004R §21.3) — the only review states. */
export const REVIEW_STATES = ['NeedsReview', 'InReview', 'Approved', 'Rejected'] as const;
export type ReviewStatusName = (typeof REVIEW_STATES)[number];

// Stage ordering (Phase 5 timeline): a later stage cannot complete while earlier are pending.
export const STAGE_ORDER: readonly DocumentState[] = [
  'Registered', 'Queued', 'Processing', 'ExtractionProcessing',
  'ValidationProcessing', 'ReviewRequired', 'InReview', 'Approved', 'Rejected',
];
const STAGE_INDEX: Record<string, number> = Object.fromEntries(STAGE_ORDER.map((s, i) => [s, i]));
// Failed may occur at any stage; approved/rejected are the two terminal review outcomes.

/** compact('Review Required') === compact('ReviewRequired') === 'reviewrequired' */
const compact = (v: unknown) => (typeof v === 'string' ? v.replace(/[^a-z]/gi, '').toLowerCase() : '');

// Inbound aliases (API spellings, legacy values) -> canonical DocumentState.
const DOCUMENT_STATE_ALIASES: Record<string, DocumentState> = {
  registered: 'Registered',
  uploaded: 'Registered',
  queued: 'Queued',
  processing: 'Processing',
  extractionprocessing: 'ExtractionProcessing',
  extraction: 'ExtractionProcessing',
  ocrc: 'ExtractionProcessing', // legacy stage label
  validationprocessing: 'ValidationProcessing',
  validation: 'ValidationProcessing',
  reviewrequired: 'ReviewRequired',
  needsreview: 'ReviewRequired',
  inreview: 'InReview',
  approved: 'Approved',
  rejected: 'Rejected',
  failed: 'Failed',
  completed: 'Approved',
  ready: 'ReviewRequired', // historical Ready records render as Review Required
};

/** Normalize any inbound spelling onto the canonical vocabulary (unknown -> Processing, tolerant). */
export function toCanonicalDocumentState(status: unknown): DocumentState {
  return DOCUMENT_STATE_ALIASES[compact(status)] ?? 'Processing';
}

// ---------------------------------------------------------------------------
// Display labels — presentation mappings ONLY (never system values)
// ---------------------------------------------------------------------------
export const DOCUMENT_STATE_LABELS: Record<DocumentState, string> = {
  Registered: 'Registered',
  Queued: 'Queued',
  Processing: 'Processing',
  ExtractionProcessing: 'Extraction Processing',
  ValidationProcessing: 'Validation Processing',
  ReviewRequired: 'Review Required',
  InReview: 'In Review',
  Approved: 'Completed', // V1: approve completes the review; there is no user-facing Approved state
  Rejected: 'Rejected',
  Failed: 'Failed',
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatusName, string> = {
  NeedsReview: 'Needs Review',
  InReview: 'In Review',
  Approved: 'Completed',
  Rejected: 'Rejected',
};

/** Display label for any spelling (canonical or legacy inbound). */
export function documentStateLabel(status: unknown): string {
  return DOCUMENT_STATE_LABELS[toCanonicalDocumentState(status)];
}
export function reviewStatusLabel(status: unknown): string {
  const c = compact(status);
  const found = (REVIEW_STATES as readonly string[]).find((r) => compact(r) === c);
  return found ? REVIEW_STATUS_LABELS[found as ReviewStatusName] : String(status ?? '');
}

/**
 * Phase 5 timeline invariant: for a document at state S, stages strictly before S are
 * completed, S is current (or terminal), stages after are pending. Failed may be terminal
 * at any point. A later stage is NEVER completed while an earlier is pending.
 */
export function timelineStageStates(state: DocumentState): {
  stage: DocumentState | 'OcrComplete';
  label: string;
  status: 'completed' | 'current' | 'pending' | 'failed';
}[] {
  const stages: Array<DocumentState | 'OcrComplete'> = [
    'Registered', 'Queued', 'OcrComplete', 'ExtractionProcessing',
    'ValidationProcessing', 'ReviewRequired', 'InReview', 'Approved',
  ];
  const failed = state === 'Failed';
  const terminalApproved = state === 'Approved';
  const terminalRejected = state === 'Rejected';
  const currentIdx =
    failed ? -1
    : state === 'Rejected' ? STAGE_INDEX['InReview']
    : STAGE_INDEX[state] ?? 0;
  // OCR completes before extraction; it has no canonical state slot, so it is completed
  // once the pipeline reaches ExtractionProcessing or later.
  const ocrDoneIdx = 2; // position in the stages list above
  const currentListIdx =
    failed ? -1
    : state === 'Rejected' ? 6 /* InReview position */
    : Math.max(0, stages.indexOf(state as (typeof stages)[number]));
  return stages.map((stage, i) => {
    let status: 'completed' | 'current' | 'pending' | 'failed';
    if (failed) status = i === 0 ? 'completed' : 'pending';
    else if (i < currentListIdx) status = 'completed';
    else if (i === currentListIdx) status = 'current';
    else status = 'pending';
    // OcrComplete is 'completed' once the pipeline passed it.
    if (stage === 'OcrComplete' && i === ocrDoneIdx && !failed && currentListIdx > i) status = 'completed';
    if (stage === 'OcrComplete' && i === ocrDoneIdx && !failed && currentListIdx === i) status = 'current';
    void currentIdx; void terminalApproved; void terminalRejected;
    return {
      stage,
      label: stage === 'OcrComplete' ? 'OCR Complete' : DOCUMENT_STATE_LABELS[stage as DocumentState],
      status,
    };
  });
}

/** Business-friendly action labels (Phase 6): developer wording replaced. */
export const LIFECYCLE_ACTION_LABELS = {
  classification: 'View Classification',
  extraction: 'View Extracted Data',
  validation: 'View Validation Results',
  review: 'Review Document',
} as const;

/** Phase 6 state rule: Review Document enabled only at ReviewRequired (+ review states). */
export function canReviewDocument(state: DocumentState): boolean {
  return state === 'ReviewRequired' || state === 'InReview';
}
export const REVIEW_DISABLED_NOTICE = 'Review available after processing completes.';