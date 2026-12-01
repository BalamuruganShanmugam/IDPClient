import { useQuery } from '@tanstack/react-query';
import { fetchDocumentStatus } from '@/services/DocumentStatusService';
import { isActiveLifecycleState } from '@/models/LifecycleState';
import type { DocumentStatusDto } from '@/models/DocumentStatusDto';

export const STATUS_POLL_INTERVAL_MS = 5000;
export const STATUS_MAX_RETRIES = 4;
export const STATUS_MAX_RETRY_DELAY_MS = 60000;

export const documentStatusQueryKeys = {
  status: (documentId: string) => ['document-status', documentId] as const,
};

/** Backoff delays: 5s, 10s, 20s, 40s (capped at 60s). */
export function statusRetryDelay(failureIndex: number) {
  return Math.min(STATUS_POLL_INTERVAL_MS * 2 ** failureIndex, STATUS_MAX_RETRY_DELAY_MS);
}

function isNonRetryable(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  return status === 401 || status === 403 || status === 404;
}

/**
 * Polls every 5s while Queued/Processing; stops on terminal/review-ready states.
 * Hidden tabs suspend polling (refetchIntervalInBackground=false); returning to the tab refetches immediately.
 * Failed requests retry with exponential backoff (max 4); progress never decreases while active.
 */
export function useDocumentStatusQuery(documentId?: string) {
  return useQuery<DocumentStatusDto>({
    queryKey: documentStatusQueryKeys.status(documentId ?? 'missing'),
    queryFn: () => fetchDocumentStatus(documentId ?? ''),
    enabled: Boolean(documentId),
    staleTime: 0,
    retry: (failureCount, error) => failureCount < STATUS_MAX_RETRIES && !isNonRetryable(error),
    retryDelay: statusRetryDelay,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.data && !isActiveLifecycleState(query.state.data.status) ? false : STATUS_POLL_INTERVAL_MS),
    structuralSharing: (oldData, newData) => {
      const prev = oldData as DocumentStatusDto | undefined;
      const next = newData as DocumentStatusDto;
      if (prev && isActiveLifecycleState(prev.status) && isActiveLifecycleState(next.status) && next.progress < prev.progress) {
        return { ...next, progress: prev.progress };
      }
      return next;
    },
  });
}
