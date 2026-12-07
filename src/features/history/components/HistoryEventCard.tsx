import { memo } from 'react';
import { HISTORY_CATEGORY_LABEL, type DocumentHistoryEvent } from '../types/HistoryModels';
import { CATEGORY_BADGE_CLASS, fieldChangeLines, formatHistoryDate, humanizeEventType } from '../utils/historyUtils';
import { ConfidenceText } from '@/shared/metadata';

type MetadataRow = { label: string; value: string };


function metadataValue(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}


// A review is replaced by a schema change or by a manual reprocess; the event's reason says which.
function supersededLabel(reason: unknown) {
  const text = typeof reason === 'string' ? reason.toLowerCase() : '';
  if (text.includes('re-extracted manually')) return 'Review Replaced (Re-extracted)';
  if (text.includes('reprocessed manually')) return 'Review Replaced (Reprocessed)';
  return 'Review Replaced (Schema Changed)';
}

function eventLabel(eventType: string) {
  switch (eventType) {
    case 'ClassificationCompleted': return 'Document Classified';
    case 'ClassificationFailed': return 'Classification Failed';
    case 'SchemaAssigned': return 'Schema Assigned';
    case 'ClassificationOverridden': return 'Classification Overridden';
    case 'DocumentStatusChanged': return 'Document Status Changed';
    // V1: approving completes the review; there is no Approved state to name.
    case 'ReviewApproved': return 'Review Completed';
    case 'ReviewRejected': return 'Review Rejected';
    // A schema change closes the review without a decision and sends the document back for processing.
    case 'ReviewSuperseded': return 'Review Replaced (Schema Changed)';
    case 'ReprocessRequested': return 'Reprocessing Requested';
    // After a schema change the saved extraction is matched to the new schema; no OCR or re-extraction.
    case 'SchemaRematched': return 'Matched to Updated Schema';
    case 'SavedExtractionReused': return 'Classified Again (Saved Extraction)';
    case 'FieldValidated': return 'Field Validated';
    case 'FieldCorrected': return 'Field Corrected';
    case 'ExportQueued': return 'Export Queued';
    case 'ExportStarted': return 'Export Started';
    case 'ExportCompleted': return 'Export Completed';
    case 'ExportFailed': return 'Export Failed';
    default: return humanizeEventType(eventType);
  }
}

function metadataRows(event: DocumentHistoryEvent) {
  const m = event.additionalMetadata ?? {};
  const rows: MetadataRow[] = [];
  switch (event.eventType) {
    case 'ClassificationCompleted':
      if (metadataValue(m.documentType)) rows.push({ label: 'Document Type', value: metadataValue(m.documentType) });
      if (typeof m.classificationConfidence === 'number') rows.push({ label: 'Classification Confidence', value: String(m.classificationConfidence) });
      if (metadataValue(m.classificationSource)) rows.push({ label: 'Classification Source', value: metadataValue(m.classificationSource) });
      return rows;
    case 'ClassificationFailed':
      return metadataValue(m.failureReason) ? [{ label: 'Failure Reason', value: metadataValue(m.failureReason) }] : [];
    case 'SchemaAssigned':
      if (metadataValue(m.schemaName)) rows.push({ label: 'Schema Name', value: metadataValue(m.schemaName) });
      if (metadataValue(m.schemaVersion)) rows.push({ label: 'Schema Version', value: metadataValue(m.schemaVersion) });
      if (metadataValue(m.documentType)) rows.push({ label: 'Document Type', value: metadataValue(m.documentType) });
      return rows;
    case 'ClassificationOverridden':
      if (metadataValue(m.oldType)) rows.push({ label: 'Old Type', value: metadataValue(m.oldType) });
      if (metadataValue(m.newType)) rows.push({ label: 'New Type', value: metadataValue(m.newType) });
      if (metadataValue(m.oldSchema)) rows.push({ label: 'Old Schema', value: metadataValue(m.oldSchema) });
      if (metadataValue(m.newSchema)) rows.push({ label: 'New Schema', value: metadataValue(m.newSchema) });
      return rows;
    case 'DocumentStatusChanged':
      if (metadataValue(m.from)) rows.push({ label: 'From', value: metadataValue(m.from) });
      if (metadataValue(m.to)) rows.push({ label: 'To', value: metadataValue(m.to) });
      return rows;
    default:
      return [];
  }
}

export const HistoryEventCardBody = memo(function HistoryEventCardBody({ event }: { event: DocumentHistoryEvent }) {
  const changes = fieldChangeLines(event);
  const title = event.eventType === 'ReviewSuperseded' ? supersededLabel(event.additionalMetadata?.reason) : eventLabel(event.eventType);
  return (
    <article className="e-card history-event__card" aria-label={`${title}, ${formatHistoryDate(event.timestamp)}`}>
      <div className="e-card-header history-event__head">
        <h3 className="e-card-title history-event__title">{title}</h3>
        <span className={`e-badge e-badge-pill ${CATEGORY_BADGE_CLASS[event.category]}`}>{HISTORY_CATEGORY_LABEL[event.category]}</span>
      </div>
      <div className="e-card-content history-event__body">
        {event.description ? <p className="history-event__desc">{event.description}</p> : null}
        {changes.length ? <ul className="history-event__details">{changes.map((c) => <li key={c}>{c}</li>)}</ul> : null}
        {event.source === 'backfill' ? <span className="e-badge e-badge-pill history-event__backfill">Backfilled</span> : null}
        {metadataRows(event).length ? (
          <dl className="history-event__metadata">
            {metadataRows(event).map(({ label, value }) => (
              <div key={label}><dt>{label}</dt><dd>{label === 'Classification Confidence' ? <ConfidenceText value={Number(value)} /> : value}</dd></div>
            ))}
          </dl>
        ) : null}
        <div className="history-event__meta muted">
          <span>{event.performedBy}</span>
          <time dateTime={event.timestamp}>{formatHistoryDate(event.timestamp)}</time>
        </div>
      </div>
    </article>
  );
});

export const HistoryEventCard = memo(function HistoryEventCard({ event }: { event: DocumentHistoryEvent }) {
  return (
    <li className="history-event">
      <span className={`history-event__dot ${CATEGORY_BADGE_CLASS[event.category]}`} aria-hidden="true" />
      <HistoryEventCardBody event={event} />
    </li>
  );
});
