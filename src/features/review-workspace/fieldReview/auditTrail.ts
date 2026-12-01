// V1 audit trail rows: reviewer, time, action, original and current value (when the server provides them).
import type { ReviewAuditEntry } from '../types/review';
import { toFieldReviewStatus, FIELD_REVIEW_PRESENTATION } from './fieldReview';

export type AuditTrailRow = {
  key: string;
  fieldName: string;
  action: string;
  originalValue: string | null;
  currentValue: string | null;
  reviewedBy: string;
  reviewedOn: string;
};

export function toAuditTrailRows(entries: ReadonlyArray<ReviewAuditEntry>): AuditTrailRow[] {
  const rows: AuditTrailRow[] = [];
  for (const entry of entries) {
    for (const change of entry.fieldChanges ?? []) {
      const status = toFieldReviewStatus(change.after.validationStatus);
      const valueChanged = change.before.fieldValue !== change.after.fieldValue;
      rows.push({
        key: `${entry.auditId}:${change.fieldId}`,
        fieldName: change.fieldName,
        // A value change is a correction even when the server still reports a legacy status.
        action: FIELD_REVIEW_PRESENTATION[valueChanged && status === 'NeedsReview' ? 'Corrected' : status].label,
        originalValue: change.before.fieldValue,
        currentValue: change.after.fieldValue,
        reviewedBy: entry.actor.name,
        reviewedOn: entry.occurredAt,
      });
    }
  }
  return rows;
}

export type ReviewEventRow = { key: string; label: string; actor: string; occurredAt: string; note: string | null };

const REVIEW_EVENT_LABELS: Record<string, string> = {
  ReviewCreated: 'Review Created',
  ReviewAssigned: 'Assigned',
  ReviewReassigned: 'Reassigned',
  ReviewStarted: 'Review Started',
  ReviewDraftSaved: 'Draft Saved',
  // V1: approving completes the review; there is no separate Approved state.
  ReviewApproved: 'Review Completed',
  ReviewRejected: 'Rejected',
};

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

/** Review-level actions (not field changes): who did what and when. Lock events are omitted as noise. */
export function toReviewEventRows(entries: ReadonlyArray<ReviewAuditEntry>): ReviewEventRow[] {
  return entries
    .filter((entry) => entry.eventType in REVIEW_EVENT_LABELS)
    .map((entry) => {
      const reason = entry.changes?.reason?.after;
      const notes = entry.changes?.notes?.after;
      return {
        key: entry.auditId,
        label: REVIEW_EVENT_LABELS[entry.eventType],
        actor: entry.actor.name,
        occurredAt: entry.occurredAt,
        note: str(reason) ?? str(notes),
      };
    });
}
