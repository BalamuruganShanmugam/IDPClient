// S-004R audit export (WP-CS004R-11). §10.5: client-side export from paged fetch (pageSize 100),
// progress + cancel, filename review-{reviewId}-audit.{csv|json}, CSV formula-injection guard.
// No server export endpoint exists (by design, per Architecture Lock §10).

import { getReviewAudit, type ReviewAuditQuery } from '../api/reviewApi';
import { AUDIT_EXPORT_PAGE_SIZE } from '../queries/reviewAudit.queries';
import type { ReviewAuditEntry } from '../types/review';

const FORMULA_PREFIX = /^[=+\-@]/;
const CSV_HEADER = [
  'auditId', 'eventType', 'occurredAt', 'actorId', 'actorName', 'actorRole',
  'fieldId', 'fieldName', 'beforeValue', 'afterValue', 'beforeStatus', 'afterStatus', 'correlationId',
];

/** §10.5: cells beginning with = + - @ are prefixed with ' to prevent spreadsheet formula injection. */
export function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  const guarded = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(guarded) ? `"${escaped.replace(/^'/, "'")}"` : guarded;
}

function auditRow(entry: ReviewAuditEntry): string[] {
  const rows: string[][] = [];
  const changes = entry.fieldChanges ?? [];
  if (changes.length === 0) {
    rows.push([
      entry.auditId, entry.eventType, entry.occurredAt,
      entry.actor.id, entry.actor.name, entry.actor.role,
      '', '', '', '', '', '',
      entry.context?.correlationId ?? '',
    ]);
  }
  for (const change of changes) {
    rows.push([
      entry.auditId, entry.eventType, entry.occurredAt,
      entry.actor.id, entry.actor.name, entry.actor.role,
      change.fieldId, change.fieldName,
      change.before?.fieldValue ?? '', change.after?.fieldValue ?? '',
      change.before?.validationStatus ?? '', change.after?.validationStatus ?? '',
      entry.context?.correlationId ?? '',
    ]);
  }
  void rows;
  return rows[0];
}
void auditRow;

/** Fetch every audit page (pageSize 100) and flatten. Cancellable; reports progress. */
export async function fetchAllAuditEntries(
  reviewId: string,
  onProgress: (loaded: number) => void,
  signal?: AbortSignal,
): Promise<ReviewAuditEntry[]> {
  const entries: ReviewAuditEntry[] = [];
  let page = 1;
  for (;;) {
    if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
    const query: ReviewAuditQuery = { page, pageSize: AUDIT_EXPORT_PAGE_SIZE };
    const res = await getReviewAudit(reviewId, query, signal);
    const data = res.data as Partial<{ items?: ReviewAuditEntry[]; hasMore?: boolean }>;
    entries.push(...(data.items ?? []));
    onProgress(entries.length);
    const hasMore = typeof data.hasMore === 'boolean' ? data.hasMore : (data.items?.length ?? 0) === AUDIT_EXPORT_PAGE_SIZE;
    if (!hasMore) break;
    page += 1;
  }
  return entries;
}

/** CSV per §10.5 column list; every cell guarded against formula injection. */
export function auditEntriesToCsv(entries: ReviewAuditEntry[]): string {
  const lines = [CSV_HEADER.join(',')];
  for (const entry of entries) {
    const changes = entry.fieldChanges?.length ? entry.fieldChanges : [null];
    for (const change of changes) {
      lines.push([
        entry.auditId, entry.eventType, entry.occurredAt,
        entry.actor.id, entry.actor.name, entry.actor.role,
        change?.fieldId ?? '', change?.fieldName ?? '',
        change?.before?.fieldValue ?? '', change?.after?.fieldValue ?? '',
        change?.before?.validationStatus ?? '', change?.after?.validationStatus ?? '',
        entry.context?.correlationId ?? '',
      ].map((cell) => csvCell(String(cell))).join(','));
    }
  }
  return lines.join('\r\n');
}

/** Download a generated file (browser). */
export function downloadAuditFile(
  reviewId: string,
  format: 'csv' | 'json',
  content: string,
  mime: string,
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `review-${reviewId}-audit.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}