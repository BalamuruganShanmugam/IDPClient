import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';
import { useDocumentHistory } from '@/features/history/hooks/useDocumentHistory';
import { formatTime } from '@/modules/monitoring/format';

/** A transaction's event log (R7.3, R8.3): time, level and event from the document history, newest first. */
export function EventLogDialog({ documentId, name, onClose }: { documentId: string; name: string; onClose: () => void }) {
  const history = useDocumentHistory(documentId);

  return (
    <ModalShell label={`Event log for ${name}`} width="640px" onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Event log</h2>
        <span className="sp1" style={{ flex: 1 }} />
        <button type="button" className="btn sm" onClick={onClose}>Close</button>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>{name} · <span className="mono">{documentId}</span></p>
      {history.isLoading ? <div className="skel" style={{ height: 80 }} aria-busy="true" /> : history.isError ? (
        <div role="alert" className="muted">
          The event log could not load. <button type="button" className="btn sm" onClick={history.refetch}>Retry</button>
        </div>
      ) : history.events.length === 0 ? <p className="muted" role="status">No events recorded.</p> : (
        <div className="tw">
          <table>
            <thead><tr><th>Time</th><th>Level</th><th>Event</th></tr></thead>
            <tbody>
              {history.events.map((event, index) => (
                <tr key={`${event.timestamp}-${event.eventType}-${index}`}>
                  <td>{formatTime(event.timestamp)}</td>
                  <td><span className={`pill ${event.category === 'Error' ? 'p-bad' : 'p-n'}`}>{event.category === 'Error' ? 'Error' : 'Info'}</span></td>
                  <td>{event.description || event.eventType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
}
