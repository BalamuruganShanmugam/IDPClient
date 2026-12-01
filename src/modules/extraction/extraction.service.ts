import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { documentExtractionSchema, type DocumentExtractionResponse } from './extraction.schemas';

function unwrapExtractionResponse(response: unknown): unknown {
  if (response && typeof response === 'object') {
    const payload = response as { data?: unknown; item?: unknown; items?: unknown; document?: unknown; result?: unknown };

    if (payload.data !== undefined) {
      return payload.data;
    }

    if (payload.item !== undefined) {
      return payload.item;
    }

    if (payload.document !== undefined) {
      return payload.document;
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

export async function getDocumentExtraction(documentId: string): Promise<DocumentExtractionResponse> {
  if (!documentId) {
    throw new Error('Document id is required');
  }

  const response = await requestJson<unknown>(API_ENDPOINTS.documents.extraction(documentId));
  return documentExtractionSchema.parse(unwrapExtractionResponse(response));
}
