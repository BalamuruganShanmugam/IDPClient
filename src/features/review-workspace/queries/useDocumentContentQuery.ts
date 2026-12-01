import { useQuery } from '@tanstack/react-query';
import { getDocumentContent } from '../services/DocumentViewerService';
import type { ReviewWorkspaceDocumentContentDto } from '../models';

export const documentContentQueryKeys = {
  content: (documentId: string) => ['review-workspace', documentId, 'content'] as const,
};

export function useDocumentContentQuery(documentId?: string) {
  return useQuery<ReviewWorkspaceDocumentContentDto>({
    queryKey: documentId ? documentContentQueryKeys.content(documentId) : ['review-workspace', 'missing-content'] as const,
    queryFn: () => getDocumentContent(documentId ?? ''),
    enabled: Boolean(documentId),
    staleTime: 30_000,
  });
}
