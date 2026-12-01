import { EXPORT_STATUS_PRESENTATION, toExportStatus } from './exportStatus';

/** Export status badge: icon + text (never colour-only). Separate from the document StatusBadge. */
export function ExportStatusBadge({ status }: { status?: unknown }) {
  const resolved = toExportStatus(status);
  const { icon, label, tone } = EXPORT_STATUS_PRESENTATION[resolved];
  return (
    <span className={`export-status-badge export-status-badge--${tone}`} role="status" aria-label={`Export status: ${label}`}>
      <span aria-hidden="true">{icon}</span> {label}
    </span>
  );
}
