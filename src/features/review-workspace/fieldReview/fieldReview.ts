// IDP V1 field-level review logic (addendum WP-V1-01). Pure functions: no React, no I/O.
// The server owns validation; this only classifies server values for display and gating.

export const FIELD_REVIEW_STATUSES = ['AutoAccepted', 'NeedsReview', 'Validated', 'Corrected'] as const;
export type FieldReviewStatus = (typeof FIELD_REVIEW_STATUSES)[number];

const compact = (value: unknown) => (typeof value === 'string' ? value.replace(/[^a-z]/gi, '').toLowerCase() : '');

/** Normalizes any server/legacy spelling. Legacy Missing -> NeedsReview, Modified -> Corrected; unknown -> NeedsReview (safe). */
export function toFieldReviewStatus(raw: unknown): FieldReviewStatus {
  switch (compact(raw)) {
    case 'autoaccepted': return 'AutoAccepted';
    case 'validated': case 'valid': return 'Validated';
    case 'corrected': case 'modified': return 'Corrected';
    default: return 'NeedsReview';
  }
}

export const FIELD_REVIEW_PRESENTATION: Record<FieldReviewStatus, { icon: string; label: string; tone: 'ok' | 'warn' | 'info' }> = {
  AutoAccepted: { icon: '✅', label: 'Auto Accepted', tone: 'ok' },
  NeedsReview: { icon: '⚠', label: 'Needs Review', tone: 'warn' },
  Validated: { icon: '✔', label: 'Validated', tone: 'ok' },
  Corrected: { icon: '✎', label: 'Corrected', tone: 'info' },
};

const REASON_LABELS: Record<string, string> = {
  lowconfidence: 'Low Confidence OCR',
  lowconfidenceocr: 'Low Confidence OCR',
  validationerror: 'Validation Failure',
  validationfailure: 'Validation Failure',
  missingrequiredfield: 'Required Field Missing',
  requiredfieldmissing: 'Required Field Missing',
  manualreviewrequired: 'Manual Review Required',
  classificationuncertain: 'Classification Ambiguous',
  classificationambiguous: 'Classification Ambiguous',
};

/** Reviewer-friendly reason; null when the server gave none. Unknown codes are spaced out rather than hidden. */
export function reviewReasonLabel(reason: unknown): string | null {
  if (typeof reason !== 'string' || !reason.trim()) return null;
  return REASON_LABELS[compact(reason)] ?? reason.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}

export type ReviewProgress = {
  total: number;
  autoAccepted: number;
  validated: number;
  corrected: number;
  needsReview: number;
  /** Whole percent, 0 when there are no fields. */
  completePct: number;
};

/** `pending` = field ids the reviewer has edited locally but not saved; they count as Corrected. */
export function computeReviewProgress(
  fields: ReadonlyArray<{ fieldId: string; status: FieldReviewStatus }>,
  pending: ReadonlySet<string> = new Set(),
): ReviewProgress {
  const counts = { autoAccepted: 0, validated: 0, corrected: 0, needsReview: 0 };
  for (const field of fields) {
    const status = pending.has(field.fieldId) ? 'Corrected' : field.status;
    if (status === 'AutoAccepted') counts.autoAccepted += 1;
    else if (status === 'Validated') counts.validated += 1;
    else if (status === 'Corrected') counts.corrected += 1;
    else counts.needsReview += 1;
  }
  const total = fields.length;
  const done = counts.autoAccepted + counts.validated + counts.corrected;
  return { total, ...counts, completePct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

/** A NeedsReview field the reviewer validated or edited counts as resolved (Validated / Corrected). */
export function resolveWithAction(status: FieldReviewStatus, action?: 'Validate' | 'Edit'): FieldReviewStatus {
  if (status !== 'NeedsReview') return status;
  if (action === 'Validate') return 'Validated';
  if (action === 'Edit') return 'Corrected';
  return status;
}

export type LiveReviewField = { fieldId: string; confidencePct: number; status: FieldReviewStatus };

/**
 * What the reviewer sees right now, including unsaved Edit / Validate actions. The progress bar, the Approve button
 * and the Approve dialog must all read this one result, never the server's saved summary (stale until the draft is saved).
 */
export function liveReviewState(
  fields: ReadonlyArray<LiveReviewField>,
  pendingActions: Readonly<Record<string, 'Validate' | 'Edit'>>,
) {
  const resolved = fields.map((f) => ({
    fieldId: f.fieldId,
    confidencePct: f.confidencePct,
    status: resolveWithAction(f.status, pendingActions[f.fieldId]),
  }));
  const progress = computeReviewProgress(resolved);
  return {
    progress,
    gate: approvalGate(progress),
    /** Low-confidence fields that are still unresolved; a corrected or validated field no longer counts. */
    unresolvedLowConfidence: resolved.filter((f) => f.confidencePct < 70 && f.status === 'NeedsReview').length,
  };
}

export type ApprovalGate = { canApprove: boolean; message: string };

export function approvalGate(progress: ReviewProgress): ApprovalGate {
  if (progress.needsReview > 0) {
    const n = progress.needsReview;
    return { canApprove: false, message: `${n} field${n === 1 ? '' : 's'} still require${n === 1 ? 's' : ''} review.` };
  }
  return { canApprove: true, message: 'Review Completed. Document can now be approved.' };
}
