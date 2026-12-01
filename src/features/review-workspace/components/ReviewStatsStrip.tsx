// S-004R statistics strip (WP-CS004R-12). §11 summary strip: average review time + oldest waiting.
import type { ReviewStatsResponse } from '../types/review';
import {
  formatAverageDuration,
  formatCount,
  formatRelativeTime,
} from '../queries/reviewStats.queries';

export function ReviewStatsStrip({ stats }: { stats: ReviewStatsResponse | undefined }) {
  if (!stats) {
    return (
      <div className="review-stats review-stats--loading" role="status" aria-label="Review statistics loading">
        <span>–</span>
        <span>–</span>
      </div>
    );
  }
  const average = formatAverageDuration(stats.averageReviewDurationSeconds);
  const oldest = formatRelativeTime(stats.oldestNeedsReviewAt);
  return (
    <div className="review-stats" role="status" aria-label="Review statistics">
      {average !== null && <span>Average review time {average}</span>}
      {oldest !== null && <span>Oldest waiting {oldest}</span>}
    </div>
  );
}

/** Tab badge per §11: count from byStatus; '–' on failure; 999+ cap with tooltip. */
export function QueueTabBadge({
  count,
  failed,
}: {
  count: number | undefined;
  failed?: boolean;
}) {
  if (failed) return <span className="review-queue-tab__badge" aria-label="count unavailable">–</span>;
  if (count == null) return null;
  const { label, tooltip } = formatCount(count);
  return (
    <span className="review-queue-tab__badge" title={tooltip} aria-label={`${count} reviews`}>
      {label}
    </span>
  );
}

/** Expose per-reason counts for the filter options (§11: count beside each reason option). */
export function reasonCounts(stats: ReviewStatsResponse | undefined): Record<string, number> {
  return stats?.byReason ?? {};
}

export function ReviewStatsSummary({ stats }: { stats: ReviewStatsResponse | undefined }) {
  const total = Object.values(stats?.byStatus ?? {}).reduce((a, b) => a + b, 0);
  const { label, tooltip } = formatCount(total);
  return (
    <span className="review-stats__total" title={tooltip} aria-label={`${total} reviews total`}>
      {label} total
    </span>
  );
}
void ReviewStatsSummary;