// S-004R-HARDENING-01 Phase 12: Dashboard readiness — S-005R score sources.
// Future dashboard widgets MUST obtain NeedsReview/InReview/Approved/Rejected counts from
// the SAME Review Domain source (GET /api/v1/reviews/stats). No UI-derived review state,
// no second truth. This module is the only sanctioned dashboard -> review stats adapter.

import type { ReviewStatusName } from '../status/statusRegistry';

export type DashboardReviewCounts = Record<ReviewStatusName, number>;

/** P10: lifecycle metrics also required by future S-005R dashboard widgets. */
export type DashboardLifecycleCounts = DashboardReviewCounts & {
  Processing: number;
  Completed: number;
};

/** Sanctioned source: the review stats query payload (§11 byStatus). */
export function toDashboardReviewCounts(
  byStatus: Record<string, number> | undefined,
): DashboardReviewCounts {
  return {
    NeedsReview: byStatus?.NeedsReview ?? 0,
    InReview: byStatus?.InReview ?? 0,
    Approved: byStatus?.Approved ?? 0,
    Rejected: byStatus?.Rejected ?? 0,
  };
}

/**
 * P10 single source of truth: dashboard lifecycle metrics = review-domain counts (above)
 * plus the document-domain Processing/Completed counts from the SAME stats payload.
 * No widget may compute these independently.
 */
export function toDashboardLifecycleCounts(
  byStatus: Record<string, number> | undefined,
): DashboardLifecycleCounts {
  return {
    ...toDashboardReviewCounts(byStatus),
    Processing: byStatus?.Processing ?? 0,
    Completed: byStatus?.Completed ?? 0,
  };
}