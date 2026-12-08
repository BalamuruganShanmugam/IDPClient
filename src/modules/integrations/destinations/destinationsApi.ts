import { requestJson } from '@/services/apiClient';
import { API_VERSION_PREFIX } from '@/services/apiRoutes';
import type { JsonObject } from './payloadMapping';

const BASE = `${API_VERSION_PREFIX}/integrations/destinations`;

export interface OperationResult { result: string; message?: string }
export interface DiscoveredColumn { name: string; type: string; isPrimaryKey: boolean }

function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

/** REST and SFTP samples: the unmapped payload the wizard previews and the schema whose field mapping the server applies to it. */
export interface SampleOptions { samplePayload?: JsonObject | null; schemaName?: string }

function post<T>(path: string, destinationType: string, cfg: Record<string, string>, sample?: SampleOptions): Promise<T> {
  const extra = sample ? { samplePayloadJson: sample.samplePayload ? JSON.stringify(sample.samplePayload) : undefined, schemaName: sample.schemaName || undefined } : {};
  return requestJson<unknown>(`${BASE}/${path}`, {
    method: 'POST',
    body: JSON.stringify({ destinationType, configurationJson: JSON.stringify(cfg), ...extra }),
  }).then((r) => unwrap<T>(r));
}

export const testUnsavedDestination = (destinationType: string, cfg: Record<string, string>) => post<OperationResult>('test', destinationType, cfg);
export const sendSampleToDestination = (destinationType: string, cfg: Record<string, string>, sample?: SampleOptions) => post<OperationResult>('sample', destinationType, cfg, sample);
/** Columns of the table named in `cfg.table` (the main table, or a child table when its name is laid over the config). */
export const discoverColumns = (cfg: Record<string, string>) => post<DiscoveredColumn[]>('database/discover-columns', 'SqlDatabase', cfg);

export interface PreviewDocument { documentId: string; fileName: string; schemaName?: string | null; approvedAt?: string | null }
export interface PreviewDocumentFields { documentId: string; schemaName?: string | null; fields: Record<string, string>; payload?: JsonObject | null }

export const fetchPreviewDocuments = () =>
  requestJson<unknown>(`${BASE}/preview-documents`).then((r) => unwrap<PreviewDocument[]>(r));
export const fetchPreviewDocument = (documentId: string) =>
  requestJson<unknown>(`${BASE}/preview-documents/${documentId}`).then((r) => unwrap<PreviewDocumentFields>(r));

/** One schema's main and child tables: whether each exists, whether Bold IDP manages it, and its columns. */
export const inspectTables = (cfg: Record<string, string>, schemaName: string) =>
  requestJson<unknown>(`${BASE}/database/inspect`, {
    method: 'POST',
    body: JSON.stringify({ destinationType: 'SqlDatabase', configurationJson: JSON.stringify(cfg), schemaName }),
  }).then((r) => unwrap<import('./databaseTables').DatabaseInspection>(r));

/** The tables of the connection's database schema, for the table-name dropdown. */
export const listTables = (cfg: Record<string, string>) =>
  requestJson<unknown>(`${BASE}/database/tables`, {
    method: 'POST',
    body: JSON.stringify({ destinationType: 'SqlDatabase', configurationJson: JSON.stringify(cfg) }),
  }).then((r) => unwrap<import('./databaseTables').DatabaseTableSummary[]>(r));
