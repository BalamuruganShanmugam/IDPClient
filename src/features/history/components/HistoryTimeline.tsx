import { SkeletonComponent } from '@syncfusion/ej2-react-notifications';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { ListViewComponent } from '@syncfusion/ej2-react-lists';
import type { DocumentHistoryEvent } from '../types/HistoryModels';
import { eventKey } from '../utils/historyUtils';
import { HistoryEventCard, HistoryEventCardBody } from './HistoryEventCard';

export const VIRTUALIZE_THRESHOLD = 100;

export function HistoryTimeline({ events, isLoading, isError, onRetry, hasAny }: {
  events: DocumentHistoryEvent[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasAny: boolean;
}) {
  if (isLoading) {
    return (
      <div role="status" aria-label="Loading history" className="history-timeline__skeleton">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="history-timeline__skeleton-row">
            <SkeletonComponent shape="Circle" width="14px" height="14px" />
            <div><SkeletonComponent width="60%" height="14px" /><SkeletonComponent width="90%" height="12px" /><SkeletonComponent width="40%" height="12px" /></div>
          </div>
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <div role="alert" className="history-panel__state">
        <strong>Unable to load history</strong>
        <ButtonComponent cssClass="e-outline" onClick={onRetry}>Retry</ButtonComponent>
      </div>
    );
  }
  if (events.length === 0) {
    return (
      <div className="history-panel__state" role="status">
        <span className="e-icons e-clock" aria-hidden="true" />
        <strong>{hasAny ? 'No Matching Events' : 'No History Available'}</strong>
        <p className="muted">{hasAny ? 'Try changing the filters.' : 'Events will appear as the document progresses through its lifecycle.'}</p>
      </div>
    );
  }
  if (events.length > VIRTUALIZE_THRESHOLD) {
    // Syncfusion ListView virtualization keeps 1000+ events smooth.
    const data = events.map((e, i) => ({ id: eventKey(e, i), text: e.eventType, event: e }));
    return (
      <ListViewComponent
        id="history-virtual-list"
        cssClass="history-virtual-list"
        dataSource={data as unknown as { [key: string]: object }[]}
        fields={{ id: 'id', text: 'text' }}
        enableVirtualization
        height="100%"
        template={(item: { event: DocumentHistoryEvent }) => <HistoryEventCardBody event={item.event} />}
        htmlAttributes={{ 'aria-label': 'History timeline' }}
      />
    );
  }
  return (
    <ol className="history-timeline" aria-label="History timeline">
      {events.map((event, i) => <HistoryEventCard key={eventKey(event, i)} event={event} />)}
    </ol>
  );
}
