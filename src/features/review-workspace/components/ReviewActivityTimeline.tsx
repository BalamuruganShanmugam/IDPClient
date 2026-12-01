// Bottom Activity History strip: latest 3 events of the shared document history; "View Full History"
// opens the one shared DocumentHistoryPanel.
import { useState } from 'react';
import { DocumentHistoryPanel, formatHistoryDate, humanizeEventType, useDocumentHistory } from '@/features/history';
import { usePermissions } from '../permissions/usePermissions';

export function ReviewActivityTimeline({ documentId, lifecycleStage }: { documentId: string; lifecycleStage?: string }) {
  const { canAudit } = usePermissions();
  const [open, setOpen] = useState(false);
  const history = useDocumentHistory(canAudit ? documentId : undefined, {}, true);
  if (!canAudit) return null;
  const latest = history.allEvents.slice(0, 3);

  return (
    <section className="activity-history" aria-label="Activity history">
      <div className="activity-history__head">
        <div>
          <h2>Activity History</h2>
          <p className="activity-history__sub muted">Latest {latest.length} of {history.allEvents.length} events</p>
        </div>
        <button type="button" className="secondary-button" onClick={() => setOpen(true)}>View Full History</button>
      </div>
      {history.isLoading ? (
        <div className="activity-history__skeleton" role="status" aria-label="Loading activity history">
          {[0, 1, 2].map((i) => <div key={i} className="activity-history__skeleton-row" />)}
        </div>
      ) : history.isError ? (
        <p role="alert" className="muted">Unable to load the activity history.</p>
      ) : latest.length === 0 ? (
        <p className="muted">No activity yet.</p>
      ) : (
        <ol className="activity-history__list">
          {latest.map((e, i) => (
            <li key={`${e.correlationId}-${i}`} className="activity-history__item">
              <strong>{humanizeEventType(e.eventType)}</strong>
              <time dateTime={e.timestamp}>{formatHistoryDate(e.timestamp)}</time>
              <span className="muted">{e.description || e.performedBy}</span>
            </li>
          ))}
        </ol>
      )}
      <DocumentHistoryPanel documentId={documentId} open={open} onClose={() => setOpen(false)} lifecycleStage={lifecycleStage} />
    </section>
  );
}
