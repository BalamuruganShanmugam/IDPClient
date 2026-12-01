import { useQuery } from '@tanstack/react-query';
import { getDocumentWorkspace } from '@/services/document.service';
import { isActiveLifecycleState, toLifecycleState } from '@/models/LifecycleState';
import { STATUS_POLL_INTERVAL_MS } from '@/hooks/useDocumentStatusQuery';

export const documentWorkspaceQueryKeys = {
  document: (documentId: string) => ['documents', documentId, 'workspace'] as const,
};

export function useDocumentWorkspaceQuery(documentId?: string) {
  return useQuery({
    queryKey: documentId ? documentWorkspaceQueryKeys.document(documentId) : ['documents', 'workspace', 'missing'] as const,
    queryFn: () => getDocumentWorkspace(documentId ?? ''),
    enabled: Boolean(documentId),
    staleTime: 30_000,
    // Keep polling while the server is still queued/processing so the page can switch to the extraction result.
    refetchInterval: (query) => {
      const data = query.state.data;
      return data && isActiveLifecycleState(toLifecycleState(data.status ?? data.documentStatus)) ? STATUS_POLL_INTERVAL_MS : false;
    },
  });
}
