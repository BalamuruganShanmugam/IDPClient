// V1 export section of the review workspace. Export is a separate lifecycle from the document status.
import { ExportStatusBadge } from './ExportStatusBadge';
import { toExportStatus } from './exportStatus';

export type ExportInfo = {
  exportStatus?: string | null;
  exportDestination?: string | null;
  exportMappingName?: string | null;
  exportLastAttemptAt?: string | null;
  exportFailureMessage?: string | null;
  exportRetryAvailable?: boolean | null;
};

const dash = (value?: string | null) => (value && value.trim() ? value : '—');

export function ExportInformation({ info }: { info: ExportInfo }) {
  const status = toExportStatus(info.exportStatus);
  return (
    <section className="export-info" aria-label="Export information">
      <h2 className="export-info__title">Export Information</h2>
      <dl className="export-info__list">
        <div><dt>Destination</dt><dd>{dash(info.exportDestination)}</dd></div>
        <div><dt>Export Mapping</dt><dd>{dash(info.exportMappingName)}</dd></div>
        <div><dt>Status</dt><dd><ExportStatusBadge status={status} /></dd></div>
      </dl>
      {status === 'ExportFailed' ? (
        <div className="export-info__error" role="alert">
          <p><strong>Last Attempt:</strong> {info.exportLastAttemptAt ? new Date(info.exportLastAttemptAt).toLocaleString() : '—'}</p>
          <p><strong>Failure Message:</strong> {dash(info.exportFailureMessage)}</p>
          <p><strong>Retry:</strong> {info.exportRetryAvailable ? 'Retry available' : 'Retry not available'}</p>
        </div>
      ) : null}
    </section>
  );
}
