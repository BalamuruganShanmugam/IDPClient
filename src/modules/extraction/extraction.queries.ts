import { useQuery } from '@tanstack/react-query';
import { getDocumentExtractionLifecycle } from './extraction.lifecycle.service';
import { getDocumentExtraction } from './extraction.service';

export const extractionQueryKeys = {
  document: (documentId: string) => ['documents', documentId, 'extraction'] as const,
  lifecycle: (documentId: string) => ['documents', documentId, 'lifecycle'] as const,
};

export function useDocumentExtractionQuery(documentId?: string) {
  return useQuery({
    queryKey: documentId ? extractionQueryKeys.document(documentId) : ['documents', 'extraction', 'missing'] as const,
    queryFn: () => getDocumentExtraction(documentId ?? ''),
    enabled: Boolean(documentId),
  });
}

export function useDocumentLifecycleQuery(documentId?: string) {
  return useQuery({
    queryKey: documentId ? extractionQueryKeys.lifecycle(documentId) : ['documents', 'lifecycle', 'missing'] as const,
    queryFn: () => getDocumentExtractionLifecycle(documentId ?? ''),
    enabled: Boolean(documentId),
    staleTime: 30_000,
  });
}
