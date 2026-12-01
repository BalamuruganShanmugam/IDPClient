import { requestJson } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';
import { resolveProgress, toLifecycleState } from '@/models/LifecycleState';
import type { ProcessingStatusDto } from '@/models/ProcessingStatusDto';

type RawProgress = Record<string, unknown>;

export function mapProcessingStatus(jobId: string, response: unknown): ProcessingStatusDto {
  let raw: RawProgress = {};
  if (response && typeof response === 'object') {
    const record = response as RawProgress;
    raw = record.data && typeof record.data === 'object' && !Array.isArray(record.data)
      ? (record.data as RawProgress)
      : record;
  }

  const status = toLifecycleState(raw.status, raw.currentStage);
  const currentStage = typeof raw.currentStage === 'string' ? raw.currentStage : '';

  return {
    jobId: typeof raw.jobId === 'string' ? raw.jobId : jobId,
    documentId: typeof raw.documentId === 'string' ? raw.documentId : '',
    status,
    currentStage,
    progress: resolveProgress(raw.progress, currentStage, status),
    createdAtUtc: typeof raw.createdAtUtc === 'string' ? raw.createdAtUtc : undefined,
    lastUpdatedUtc: typeof raw.lastUpdatedUtc === 'string' ? raw.lastUpdatedUtc : undefined,
  };
}

export async function fetchProcessingStatus(jobId: string): Promise<ProcessingStatusDto> {
  const response = await requestJson<unknown>(API_ENDPOINTS.processing.jobProgress(jobId));
  return mapProcessingStatus(jobId, response);
}
