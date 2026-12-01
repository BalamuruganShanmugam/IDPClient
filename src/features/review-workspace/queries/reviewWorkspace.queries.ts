import { useQuery } from '@tanstack/react-query';
import { fetchReviewWorkspace } from '../services/reviewWorkspace.service';
import type { DocumentReviewWorkspaceDto } from '../models';

export const reviewWorkspaceQueryKeys = {
  workspace: (documentId: string) => ['review-workspace', documentId] as const,
};

export function useReviewWorkspaceQuery(documentId?: string) {
  return useQuery<DocumentReviewWorkspaceDto>({
    queryKey: documentId ? reviewWorkspaceQueryKeys.workspace(documentId) : ['review-workspace', 'missing'] as const,
    queryFn: () => fetchReviewWorkspace(documentId ?? ''),
    enabled: Boolean(documentId),
    staleTime: 30_000,
  });
}
