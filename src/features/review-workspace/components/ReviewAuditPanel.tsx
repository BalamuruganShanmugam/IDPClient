// V1 audit trail in the review workspace: field-level review actions (original vs current value, reviewer, time)
// and review-level events. Data: GET /reviews/{id}/audit via useReviewAuditQuery (permission Review.Audit.Read).
import { useState } from 'react';
import { formatHistoryDate } from '@/features/history';
import { useReviewAuditQuery } from '../queries/reviewAudit.queries';
import { toAuditTrailRows, toReviewEventRows } from '../fieldReview/auditTrail';
import { usePermissions } from '../permissions/usePermissions';

const show = (value: string | null) => (value === null || value === '' ? '—' : value);

export function ReviewAuditPanel({ reviewId }: { reviewId: string }) {
  const { canAudit } = usePermissions();
  const [page, setPage] = useState(1);
  const query = useReviewAuditQuery(canAudit ? reviewId : undefined, { page });
  if (!canAudit) return null;

  const entries = query.data?.items ?? [];
  const fieldRows = toAuditTrailRows(entries);
  const eventRows = toReviewEventRows(entries);

  return (
    <section className="review-audit" aria-label="Review audit trail">
      <h2 className="review-audit__title">Review Audit Trail</h2>
      {query.isLoading ? (
        <p role="status" className="muted">Loading audit trail…</p>
      ) : query.isError ? (
        <p role="alert" className="muted">Unable to load the audit trail. <button type="button" className="secondary-button" onClick={() => void query.refetch()}>Retry</button></p>
      ) : fieldRows.length === 0 && eventRows.length === 0 ? (
        <p className="muted">No review activity has been recorded yet.</p>
      ) : (
        <>
          {fieldRows.length > 0 ? (
            <table className="review-audit__table">
              <caption className="visually-hidden">Field review actions</caption>
              <thead>
                <tr><th>Field</th><th>Original</th><th>Current</th><th>Status</th><th>Reviewed By</th><th>Reviewed On</th></tr>
              </thead>
              <tbody>
                {fieldRows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.fieldName}</td>
                    <td>{show(row.originalValue)}</td>
                    <td>{show(row.currentValue)}</td>
                    <td>{row.action}</td>
                    <td>{row.reviewedBy}</td>
                    <td><time dateTime={row.reviewedOn}>{formatHistoryDate(row.reviewedOn)}</time></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {eventRows.length > 0 ? (
            <ol className="review-audit__events" aria-label="Review events">
              {eventRows.map((row) => (
                <li key={row.key}>
                  <strong>{row.label}</strong> by {row.actor}
                  <time dateTime={row.occurredAt}> {formatHistoryDate(row.occurredAt)}</time>
                  {row.note ? <span className="muted"> — {row.note}</span> : null}
                </li>
              ))}
            </ol>
          ) : null}
        </>
      )}
      {(page > 1 || query.data?.hasMore) ? (
        <div className="review-audit__paging">
          <button type="button" className="secondary-button" disabled={page <= 1 || query.isFetching} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
          <span className="muted">Page {page}</span>
          <button type="button" className="secondary-button" disabled={!query.data?.hasMore || query.isFetching} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      ) : null}
    </section>
  );
}
