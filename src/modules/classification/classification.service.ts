import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { documentClassificationSchema, type DocumentClassificationDto } from './classification.schemas';

function unwrapClassificationResponse(response: unknown): unknown {
  if (response && typeof response === 'object') {
    const payload = response as { data?: unknown; item?: unknown; items?: unknown };

    if (payload.data !== undefined) {
      return payload.data;
    }

    if (payload.item !== undefined) {
      return payload.item;
    }

    if (Array.isArray(payload.items) && payload.items.length > 0) {
      return payload.items[0];
    }
  }

  return response;
}

export async function getDocumentClassification(documentId: string): Promise<DocumentClassificationDto> {
  if (!documentId) {
    throw new Error('Document id is required');
  }

  const response = await requestJson<unknown>(API_ENDPOINTS.documents.classification(documentId));
  return documentClassificationSchema.parse(unwrapClassificationResponse(response));
}

export async function applyClassificationOverride(documentId: string, documentType: string): Promise<DocumentClassificationDto> {
  if (!documentId) {
    throw new Error('Document id is required');
  }

  if (!documentType) {
    throw new Error('A document type must be selected');
  }

  const response = await requestJson<unknown>(API_ENDPOINTS.documents.classificationOverride(documentId), {
    method: 'POST',
    body: JSON.stringify({ documentType }),
  });

  return documentClassificationSchema.parse(unwrapClassificationResponse(response));
}
