// IDP V1 export lifecycle (addendum WP-V1-07). Separate from the document lifecycle.

export const EXPORT_STATUSES = ['NotExported', 'Queued', 'Exporting', 'Exported', 'ExportFailed'] as const;
export type ExportStatus = (typeof EXPORT_STATUSES)[number];

const compact = (value: unknown) => (typeof value === 'string' ? value.replace(/[^a-z]/gi, '').toLowerCase() : '');

/** Absent/unknown export status is NotExported (older servers do not send it). */
export function toExportStatus(raw: unknown): ExportStatus {
  switch (compact(raw)) {
    case 'pending': case 'queued': return 'Queued';
    case 'exporting': return 'Exporting';
    case 'exported': return 'Exported';
    case 'exportfailed': case 'failed': case 'failedpermanent': return 'ExportFailed';
    default: return 'NotExported';
  }
}

export const EXPORT_STATUS_PRESENTATION: Record<ExportStatus, { icon: string; label: string; tone: 'neutral' | 'warning' | 'info' | 'success' | 'danger' }> = {
  NotExported: { icon: '⚪', label: 'Not Exported', tone: 'neutral' },
  Queued: { icon: '🟡', label: 'Queued', tone: 'warning' },
  Exporting: { icon: '🔵', label: 'Exporting', tone: 'info' },
  Exported: { icon: '🟢', label: 'Exported', tone: 'success' },
  ExportFailed: { icon: '🔴', label: 'Export Failed', tone: 'danger' },
};

export type ExportSummary = Record<Exclude<ExportStatus, 'NotExported'>, number>;

export function summarizeExports(items: ReadonlyArray<{ exportStatus?: unknown }>): ExportSummary {
  const summary: ExportSummary = { Queued: 0, Exporting: 0, Exported: 0, ExportFailed: 0 };
  for (const item of items) {
    const status = toExportStatus(item.exportStatus);
    if (status !== 'NotExported') summary[status] += 1;
  }
  return summary;
}
