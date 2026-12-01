import { HISTORY_CATEGORIES, type DocumentHistoryEvent, type HistoryCategory } from '../types/HistoryModels';

export const CATEGORY_BADGE_CLASS: Record<HistoryCategory, string> = {
  System: 'history-badge--system',
  Workflow: 'history-badge--workflow',
  Review: 'history-badge--review',
  UserAction: 'history-badge--user',
  Error: 'history-badge--error',
};

export function humanizeEventType(type: string) {
  return type.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
}

/** Backward compatibility ONLY: used when the server omits `category`. */
export function mapLegacyCategory(eventType: string): HistoryCategory {
  const t = eventType.toLowerCase();
  // A reviewer rejection is a review decision, not a system error.
  if (/^review(rejected|approved)$/.test(t)) return 'Review';
  if (/fail|error|reject|exception/.test(t)) return 'Error';
  if (/review|approv|lock|assign|draft/.test(t)) return 'Review';
  if (/field|modif|edit|upload|download|comment|delet/.test(t)) return 'UserAction';
  if (/queue|process|extract|ocr|classif|workflow|stage|start|complet/.test(t)) return 'Workflow';
  return 'System';
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

/** Accepts the canonical DTO and the legacy shape (type/user/occurredAt). */
export function normalizeHistoryEvent(raw: unknown, documentId: string, index: number): DocumentHistoryEvent {
  const r = (raw ?? {}) as Record<string, unknown>;
  const eventType = str(r.eventType ?? r.type) || 'Event';
  const serverCategory = str(r.category).replace(/\s+/g, '') as HistoryCategory;
  return {
    documentId: str(r.documentId) || documentId,
    reviewId: r.reviewId ? str(r.reviewId) : undefined,
    eventType,
    category: HISTORY_CATEGORIES.includes(serverCategory) ? serverCategory : mapLegacyCategory(eventType),
    description: str(r.description ?? r.message),
    performedBy: str(r.performedBy ?? r.user ?? r.actor ?? r.userName) || 'System',
    timestamp: str(r.timestamp ?? r.occurredAt),
    source: str(r.source),
    correlationId: r.correlationId ? str(r.correlationId) : (r.id ? str(r.id) : (r.eventId ? str(r.eventId) : `${index}`)),
    additionalMetadata: (r.additionalMetadata ?? r.metadata) as Record<string, unknown> | undefined,
  };
}

export function eventKey(e: DocumentHistoryEvent, index: number) {
  return `${e.correlationId ?? ''}|${e.eventType}|${e.timestamp}|${index}`;
}

export function sortNewestFirst(events: DocumentHistoryEvent[]) {
  return [...events].sort((a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 28-Oct-2026 10:22 AM */
export function formatHistoryDate(value?: string) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return value || '—';
  const h = d.getHours();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${MONTHS[d.getMonth()]}-${d.getFullYear()} ${pad(h % 12 || 12)}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

/** FieldModified metadata -> "InvoiceNumber: ABC123 → ABC124" lines. */
export function fieldChangeLines(e: DocumentHistoryEvent): string[] {
  const m = e.additionalMetadata;
  if (!m) return [];
  const line = (name: unknown, before: unknown, after: unknown) =>
    `${str(name) || 'Field'}: ${str(before) || '(empty)'} → ${str(after) || '(empty)'}`;
  const list = (m.fieldChanges ?? m.changes) as unknown;
  if (Array.isArray(list)) {
    return list.map((c) => {
      const o = c as Record<string, unknown>;
      const b = o.before as Record<string, unknown> | undefined;
      const a = o.after as Record<string, unknown> | undefined;
      return line(o.fieldName ?? o.field, o.oldValue ?? b?.fieldValue ?? o.before, o.newValue ?? a?.fieldValue ?? o.after);
    });
  }
  const name = m.fieldName ?? m.field;
  const before = m.oldValue ?? m.previousValue ?? m.before;
  const after = m.newValue ?? m.after;
  return name && (before !== undefined || after !== undefined) ? [line(name, before, after)] : [];
}

export function matchesSearch(e: DocumentHistoryEvent, query: string) {
  const q = query.trim().toLowerCase();
  return !q || `${humanizeEventType(e.eventType)} ${e.description} ${e.performedBy}`.toLowerCase().includes(q);
}

function csvCell(value: string) {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function historyToCsv(events: DocumentHistoryEvent[]) {
  return ['Event,Category,Description,Performed By,Timestamp,Source,CorrelationId', ...events.map((e) =>
    [humanizeEventType(e.eventType), e.category, e.description, e.performedBy, e.timestamp, e.source, e.correlationId ?? ''].map(csvCell).join(','))].join('\r\n');
}

export function saveBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
