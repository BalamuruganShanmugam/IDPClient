// S-004R repository/review state reconciliation (Runtime Remediation).
// Objective: "Review Queue becomes source of truth for review status."
// The Repository's pipeline-derived 'Needs Review' count (documents whose documentStatus
// reached 'Review Required') can contradict the review queue (GET /reviews may be empty when
// review records were never created server-side). Reconciliation rules:
//   - When review stats are available, byStatus.NeedsReview is authoritative.
//   - When the review API is unreachable/unauthenticated, fall back to the pipeline count.
//   - An inconsistency (pipeline > review count) is surfaced, not hidden.

export type ReviewStatsLike = { byStatus?: Record<string, number> } | undefined;

export type Reconciliation = {
  needsReviewCount: number;
  source: 'review-queue' | 'pipeline';
  inconsistent: boolean;
};

export function reconcileNeedsReview(
  pipelineCount: number,
  reviewStats: ReviewStatsLike,
  reviewApiAvailable: boolean,
): Reconciliation {
  const reviewCount = reviewStats?.byStatus?.NeedsReview;
  if (reviewApiAvailable && typeof reviewCount === 'number') {
    return {
      needsReviewCount: reviewCount,
      source: 'review-queue',
      // Pipeline flagged documents needing review but no review records exist for them:
      // breakpoint A (review record never created) — surfaced to the user.
      inconsistent: pipelineCount !== reviewCount,
    };
  }
  return { needsReviewCount: pipelineCount, source: 'pipeline', inconsistent: false };
}