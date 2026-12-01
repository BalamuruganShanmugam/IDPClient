import { useQuery } from '@tanstack/react-query';
import { fetchProcessingStatus } from '@/services/ProcessingStatusService';
import { isActiveLifecycleState } from '@/models/LifecycleState';
import type { ProcessingStatusDto } from '@/models/ProcessingStatusDto';
import { STATUS_POLL_INTERVAL_MS } from './useDocumentStatusQuery';

export const processingStatusQueryKeys = {
  job: (jobId: string) => ['processing-status', jobId] as const,
};

export function useProcessingStatusQuery(jobId?: string) {
  return useQuery<ProcessingStatusDto>({
    queryKey: processingStatusQueryKeys.job(jobId ?? 'missing'),
    queryFn: () => fetchProcessingStatus(jobId ?? ''),
    enabled: Boolean(jobId),
    staleTime: 0,
    refetchInterval: (query) => (query.state.data && !isActiveLifecycleState(query.state.data.status) ? false : STATUS_POLL_INTERVAL_MS),
  });
}
