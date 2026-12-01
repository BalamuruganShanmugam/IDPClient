import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { processingStatusRecordSchema, type ProcessingStatusRecordDto } from '@/modules/processing-status/processingStatus.schemas';
import type { ProcessingStatusRecord } from '@/modules/processing-status/types';

function unwrapLifecycleResponse(response: unknown): unknown {
  if (response && typeof response === 'object') {
    const payload = response as { data?: unknown; item?: unknown; items?: unknown; record?: unknown; result?: unknown };

    if (payload.data !== undefined) {
      return payload.data;
    }

    if (payload.item !== undefined) {
      return payload.item;
    }

    if (payload.record !== undefined) {
      return payload.record;
    }

    if (payload.result !== undefined) {
      return payload.result;
    }

    if (Array.isArray(payload.items) && payload.items.length > 0) {
      return payload.items[0];
    }
  }

  return response;
}

function toProcessingStatusRecord(record: ProcessingStatusRecordDto): ProcessingStatusRecord {
  return {
    ...record,
    documentStatus: record.status,
    startedAt: record.startTime,
    currentStage: record.currentStage as ProcessingStatusRecord['currentStage'],
  };
}

export async function getDocumentExtractionLifecycle(documentId: string): Promise<ProcessingStatusRecord> {
  if (!documentId) {
    throw new Error('Document id is required');
  }

  const response = await requestJson<unknown>(API_ENDPOINTS.documents.status(documentId));
  return toProcessingStatusRecord(processingStatusRecordSchema.parse(unwrapLifecycleResponse(response)));
}
