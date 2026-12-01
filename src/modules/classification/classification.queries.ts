import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getProcessingStatus } from '@/modules/processing-status/processingStatus.service';
import { applyClassificationOverride, getDocumentClassification } from './classification.service';

export const classificationQueryKeys = {
  document: (documentId: string) => ['documents', documentId, 'classification'] as const,
  lifecycle: (documentId: string) => ['documents', documentId, 'lifecycle'] as const,
};

export function useDocumentClassificationQuery(documentId?: string) {
  return useQuery({
    queryKey: documentId ? classificationQueryKeys.document(documentId) : ['documents', 'classification', 'missing'] as const,
    queryFn: () => getDocumentClassification(documentId ?? ''),
    enabled: Boolean(documentId),
  });
}

export function useDocumentLifecycleQuery(documentId?: string) {
  return useQuery({
    queryKey: documentId ? classificationQueryKeys.lifecycle(documentId) : ['documents', 'lifecycle', 'missing'] as const,
    queryFn: () => getProcessingStatus(documentId ?? ''),
    enabled: Boolean(documentId),
    staleTime: 30_000,
  });
}

export function useApplyClassificationOverrideMutation(documentId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (documentType: string) => applyClassificationOverride(documentId ?? '', documentType),
    onSuccess: async () => {
      if (!documentId) {
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: classificationQueryKeys.document(documentId) }),
        queryClient.invalidateQueries({ queryKey: classificationQueryKeys.lifecycle(documentId) }),
      ]);
    },
  });
}
