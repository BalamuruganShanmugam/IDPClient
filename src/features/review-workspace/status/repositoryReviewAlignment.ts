// S-004R Phase 2 (repository -> review synchronization): the review queue is the
// source of truth for review state. The repository's derived 'Needs Review' must be
// aligned with actual review records (existence + counts), with pipeline fallback
// only when the review service is unavailable.

import type { ReviewStatusName } from './documentStatus';

export type QueueCountLike = Partial<Record<ReviewStatusName, number>>;

export type RepositoryReviewAlignment = {
  /** True when repository shows Needs Review AND a review record exists for the document. */
  synchronized: boolean;
  /** Repository 'Needs Review' count aligned to the queue source of truth. */
  repositoryNeedsReviewCount: number;
  source: 'review-queue' | 'pipeline';
};

/**
 * Align the repository's pipeline-derived Needs Review count with the review queue.
 * Breakpoint detection (remediation Phase 2):
 *   A/B review records missing vs pipeline claims  -> synchronized=false (surfaced, never hidden)
 *   C/E queue counts < pipeline claims            -> synchronized=false
 * D (status mapping) is handled by the canonical normalizer (Phase 1).
 */
export function alignRepositoryReviewState(
  pipelineNeedsReviewCount: number,
  queueCounts: QueueCountLike | undefined,
  reviewApiAvailable: boolean,
): RepositoryReviewAlignment {
  if (!reviewApiAvailable || queueCounts === undefined) {
    return { synchronized: true, repositoryNeedsReviewCount: pipelineNeedsReviewCount, source: 'pipeline' };
  }
  const queueNeedsReview = (queueCounts.NeedsReview ?? 0) + (queueCounts.InReview ?? 0);
  const synchronized = pipelineNeedsReviewCount === queueNeedsReview;
  return {
    synchronized,
    // Source of truth: the queue. The repository count follows it (never a second truth).
    repositoryNeedsReviewCount: synchronized ? pipelineNeedsReviewCount : queueNeedsReview,
    source: 'review-queue',
  };
}