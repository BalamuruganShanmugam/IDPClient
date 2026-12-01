import type { DocumentHistoryEvent } from '../types/HistoryModels';
import { formatHistoryDate, humanizeEventType } from '../utils/historyUtils';

export function HistorySummary({ events, lifecycleStage }: { events: DocumentHistoryEvent[]; lifecycleStage?: string }) {
  const last = events[0];
  return (
    <dl className="history-panel__summary" aria-label="History summary">
      <div><dt>Total Events</dt><dd>{events.length}</dd></div>
      <div><dt>Lifecycle Stage</dt><dd>{lifecycleStage ?? '—'}</dd></div>
      <div><dt>Last Activity</dt><dd>{last ? humanizeEventType(last.eventType) : '—'}</dd></div>
      <div><dt>Last Updated</dt><dd>{formatHistoryDate(last?.timestamp)}</dd></div>
    </dl>
  );
}
