import { ExportStatusBadge } from './ExportStatusBadge';

/** The export badge as a button that opens the export details. With no known export it stays a plain badge. */
export function ExportBadgeButton({ status, exportId, onOpen }: { status?: unknown; exportId?: string; onOpen: (exportId: string) => void }) {
  if (!exportId) return <ExportStatusBadge status={status} />;
  return (
    <button type="button" className="export-badge-button" aria-label="View export details" onClick={() => onOpen(exportId)}>
      <ExportStatusBadge status={status} />
    </button>
  );
}
