// S-009A server export API (read side). The repository/review-queue payloads carry no export status, so the client
// joins GET /exports to documents by documentId. Export state is display-only and never alters document status.
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';

export type ExportListItemDto = {
  id: string;
  documentId: string;
  documentName?: string | null;
  status?: string | null;
  destinationName?: string | null;
  attempts: number;
  correlationId?: string | null;
  createdOn: string;
  updatedOn: string;
};

type ExportListResponse = { items?: ExportListItemDto[] | null; page: number; pageSize: number; total: number };

export type ExportDetailDto = {
  id: string;
  documentId: string;
  documentName?: string | null;
  status?: string | null;
  destination?: { id?: string | null; name?: string | null } | null;
  mapping?: { id?: string | null; version?: string | null } | null;
  attempts: number;
  maximumAttempts: number;
  failureReason?: string | null;
  correlationId?: string | null;
  payloadHash?: string | null;
  createdOn: string;
  updatedOn: string;
  lastAttemptOn?: string | null;
};
export type ExportHistoryEventDto = { event?: string | null; timestamp: string; correlationId?: string | null; detail?: string | null };
export type ExportAttemptDto = {
  attemptNumber: number;
  result?: string | null;
  responseCode?: string | null;
  failureReason?: string | null;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  correlationId?: string | null;
  requestPayload?: string | null;
  responsePayload?: string | null;
};
export type ExportAttemptsDto = { exportId: string; payloadSnapshot?: string | null; payloadHash?: string | null; attempts?: ExportAttemptDto[] | null };
export type ConnectorHealthDto = { id?: string; connectorType?: string | null; status: number | string; lastSuccess?: string | null; lastFailure?: string | null };
export type ExportMetricsDto = {
  exportCount: number; successCount: number; failureCount: number; retryCount: number; successRate: number;
  averageDeliveryDurationMs: number; lastSuccess?: string | null; lastFailure?: string | null;
};
export type ExportMonitoringDto = { health: ConnectorHealthDto; metrics: ExportMetricsDto };
export type ManualRetryDto = { status?: string | null; attempt: number };

/** The server may wrap bodies as { data }; accept both. */
function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return ((wrapped && typeof wrapped === 'object' && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T);
}

/** Server caps page size at 100. */
export const EXPORT_LIST_PAGE_SIZE = 100;

export async function fetchExportList(): Promise<ExportListItemDto[]> {
  const query = new URLSearchParams({ page: '1', pageSize: String(EXPORT_LIST_PAGE_SIZE) });
  const response = await requestJson<ExportListResponse | { data?: ExportListResponse }>(`${API_ENDPOINTS.exports.list}?${query.toString()}`);
  const payload = ((response as { data?: ExportListResponse }).data ?? response) as ExportListResponse;
  return payload.items ?? [];
}

/** Latest export status per document. The list is newest first, so the first entry per document wins. */
export function latestExportStatusByDocument(items: ReadonlyArray<ExportListItemDto>): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    if (item.documentId && !map.has(item.documentId)) map.set(item.documentId, item.status ?? '');
  }
  return map;
}

/** Latest export id per document, so a status badge can open that export's details. */
export function latestExportIdByDocument(items: ReadonlyArray<ExportListItemDto>): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    if (item.documentId && !map.has(item.documentId)) map.set(item.documentId, item.id);
  }
  return map;
}

/** One page of the export list for the Deliveries screen. The server filters by status and documentId only. */
export async function fetchExportPage(args: { page: number; pageSize: number; status?: string }): Promise<{ items: ExportListItemDto[]; total: number; page: number; pageSize: number }> {
  const query = new URLSearchParams({ page: String(args.page), pageSize: String(Math.min(args.pageSize, EXPORT_LIST_PAGE_SIZE)) });
  if (args.status && args.status !== 'All') query.set('status', args.status);
  const payload = unwrap<ExportListResponse>(await requestJson<unknown>(`${API_ENDPOINTS.exports.list}?${query.toString()}`));
  return { items: payload.items ?? [], total: payload.total ?? 0, page: payload.page ?? args.page, pageSize: payload.pageSize ?? args.pageSize };
}

export async function fetchExportDetail(id: string): Promise<ExportDetailDto> {
  return unwrap<ExportDetailDto>(await requestJson<unknown>(API_ENDPOINTS.exports.detail(id)));
}

export async function fetchExportHistory(id: string): Promise<ExportHistoryEventDto[]> {
  return unwrap<{ events?: ExportHistoryEventDto[] | null }>(await requestJson<unknown>(API_ENDPOINTS.exports.history(id))).events ?? [];
}

export async function fetchExportAttempts(id: string): Promise<ExportAttemptsDto> {
  return unwrap<ExportAttemptsDto>(await requestJson<unknown>(API_ENDPOINTS.exports.attempts(id)));
}

export async function fetchExportMonitoring(): Promise<ExportMonitoringDto> {
  return unwrap<ExportMonitoringDto>(await requestJson<unknown>(API_ENDPOINTS.exports.monitoring));
}

/** Requeues a FailedPermanent export. The server answers 409 for any other status. */
export async function retryExport(id: string): Promise<ManualRetryDto> {
  return unwrap<ManualRetryDto>(await requestJson<unknown>(API_ENDPOINTS.exports.retry(id), { method: 'POST' }));
}

const CONNECTOR_HEALTH_LABELS = ['Healthy', 'Warning', 'Offline'] as const;
/** Health arrives as an enum number (0 Healthy, 1 Warning, 2 Offline) or its name. */
export function connectorHealthLabel(status: unknown): (typeof CONNECTOR_HEALTH_LABELS)[number] | 'Unknown' {
  if (typeof status === 'number') return CONNECTOR_HEALTH_LABELS[status] ?? 'Unknown';
  const match = CONNECTOR_HEALTH_LABELS.find((label) => label.toLowerCase() === String(status ?? '').toLowerCase());
  return match ?? 'Unknown';
}

/** Retry is offered only for FailedPermanent (the server rejects everything else with 409). */
export function canRetryExport(status: unknown): boolean {
  return String(status ?? '').replace(/[^a-z]/gi, '').toLowerCase() === 'failedpermanent';
}

/** Attempt payloads are strings; show JSON pretty-printed, anything else as received. */
export function formatPayload(value: string | null | undefined): string {
  if (!value) return '';
  try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return value; }
}

/** Outcome of retrying a document's failed exports. */
export type DocumentExportRetry = { retried: number; stillRetrying: number };

/**
 * "Retry Export" for one document: retries each destination whose latest export failed permanently. Exports still being retried
 * automatically are left alone (the server refuses a manual retry for them).
 */
export async function retryFailedExportsForDocument(documentId: string): Promise<DocumentExportRetry> {
  const query = new URLSearchParams({ page: '1', pageSize: String(EXPORT_LIST_PAGE_SIZE), documentId });
  const payload = unwrap<ExportListResponse>(await requestJson<unknown>(`${API_ENDPOINTS.exports.list}?${query.toString()}`));
  // Newest first: the first export per destination is its latest.
  const latest = new Map<string, ExportListItemDto>();
  for (const item of (payload.items ?? []).filter((i) => i.documentId === documentId)) {
    const key = item.destinationName ?? item.id;
    if (!latest.has(key)) latest.set(key, item);
  }
  const norm = (s?: string | null) => (s ?? '').replace(/[^a-z]/gi, '').toLowerCase();
  const permanent = [...latest.values()].filter((i) => norm(i.status) === 'failedpermanent');
  const transient = [...latest.values()].filter((i) => norm(i.status) === 'failed');
  for (const item of permanent) await retryExport(item.id);
  return { retried: permanent.length, stillRetrying: transient.length };
}

