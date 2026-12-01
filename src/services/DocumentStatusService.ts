import { requestJson } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';
import { resolveProgress, toLifecycleState } from '@/models/LifecycleState';
import type { DocumentStatusDto } from '@/models/DocumentStatusDto';

type RawStatus = Record<string, unknown>;

function unwrap(response: unknown): RawStatus {
  if (response && typeof response === 'object') {
    const record = response as RawStatus;
    if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
      return record.data as RawStatus;
    }
    return record;
  }
  return {};
}

export function mapDocumentStatus(documentId: string, response: unknown): DocumentStatusDto {
  const raw = unwrap(response);
  const status = toLifecycleState(raw.status ?? raw.documentStatus, raw.currentStage);
  const currentStage = typeof raw.currentStage === 'string' ? raw.currentStage : '';

  return {
    documentId: typeof raw.documentId === 'string' ? raw.documentId : documentId,
    status,
    currentStage,
    progress: resolveProgress(raw.progress, currentStage, status),
    lastUpdatedUtc: typeof raw.lastUpdatedUtc === 'string' ? raw.lastUpdatedUtc : undefined,
    failureReason: typeof raw.failureReason === 'string' && raw.failureReason.trim() ? raw.failureReason : undefined,
    failureCode: typeof raw.failureCode === 'string' && raw.failureCode.trim() ? raw.failureCode : undefined,
  };
}

export async function fetchDocumentStatus(documentId: string): Promise<DocumentStatusDto> {
  const response = await requestJson<unknown>(API_ENDPOINTS.documents.status(documentId));
  return mapDocumentStatus(documentId, response);
}
