import { requestJson } from '@/services/apiClient';
import { API_VERSION_PREFIX } from '@/services/apiRoutes';

const BASE = `${API_VERSION_PREFIX}/integrations/destinations`;

export interface OperationResult { result: string; message?: string }
export interface DiscoveredColumn { name: string; type: string; isPrimaryKey: boolean }

function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

function post<T>(path: string, destinationType: string, cfg: Record<string, string>): Promise<T> {
  return requestJson<unknown>(`${BASE}/${path}`, {
    method: 'POST',
    body: JSON.stringify({ destinationType, configurationJson: JSON.stringify(cfg) }),
  }).then((r) => unwrap<T>(r));
}

export const testUnsavedDestination = (destinationType: string, cfg: Record<string, string>) => post<OperationResult>('test', destinationType, cfg);
export const sendSampleToDestination = (destinationType: string, cfg: Record<string, string>) => post<OperationResult>('sample', destinationType, cfg);
export const discoverColumns = (cfg: Record<string, string>) => post<DiscoveredColumn[]>('database/discover-columns', 'SqlDatabase', cfg);

export interface PreviewDocument { documentId: string; fileName: string; approvedAt?: string | null }
export interface PreviewDocumentFields { documentId: string; fields: Record<string, string> }

export const fetchPreviewDocuments = () =>
  requestJson<unknown>(`${BASE}/preview-documents`).then((r) => unwrap<PreviewDocument[]>(r));
export const fetchPreviewDocument = (documentId: string) =>
  requestJson<unknown>(`${BASE}/preview-documents/${documentId}`).then((r) => unwrap<PreviewDocumentFields>(r));
