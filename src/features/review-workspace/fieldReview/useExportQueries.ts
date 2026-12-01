import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  canRetryExport, fetchExportAttempts, fetchExportDetail, fetchExportHistory, fetchExportMonitoring, fetchExportPage, retryExport,
} from './exportsApi';

const POLL_MS = 30_000;
const DRAWER_POLL_MS = 10_000;
const FINISHED = new Set(['exported', 'failedpermanent']);
const isFinished = (status: unknown) => FINISHED.has(String(status ?? '').replace(/[^a-z]/gi, '').toLowerCase());

export const exportKeys = {
  page: (page: number, pageSize: number, status: string) => ['exports', 'page', page, pageSize, status] as const,
  detail: (id: string) => ['exports', 'detail', id] as const,
  history: (id: string) => ['exports', 'history', id] as const,
  attempts: (id: string) => ['exports', 'attempts', id] as const,
  monitoring: ['exports', 'monitoring'] as const,
};

export function useExportPage(page: number, pageSize: number, status: string) {
  return useQuery({
    queryKey: exportKeys.page(page, pageSize, status),
    queryFn: () => fetchExportPage({ page, pageSize, status }),
    placeholderData: keepPreviousData,
    refetchInterval: POLL_MS,
  });
}

export function useExportMonitoring() {
  return useQuery({ queryKey: exportKeys.monitoring, queryFn: fetchExportMonitoring, refetchInterval: POLL_MS, retry: false });
}

export function useExportDetail(id: string | null) {
  return useQuery({
    queryKey: exportKeys.detail(id ?? ''),
    queryFn: () => fetchExportDetail(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => (isFinished(query.state.data?.status) ? false : DRAWER_POLL_MS),
  });
}

export function useExportHistory(id: string | null, enabled: boolean) {
  return useQuery({ queryKey: exportKeys.history(id ?? ''), queryFn: () => fetchExportHistory(id as string), enabled: Boolean(id) && enabled });
}

export function useExportAttempts(id: string | null, enabled: boolean) {
  return useQuery({ queryKey: exportKeys.attempts(id ?? ''), queryFn: () => fetchExportAttempts(id as string), enabled: Boolean(id) && enabled });
}

/** Retry one export. Only FailedPermanent is sent; the server's 409 for anything else is surfaced by the caller. */
export function useRetryExport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: unknown }) => {
      if (!canRetryExport(status)) throw new Error('Only exports that failed permanently can be retried.');
      return retryExport(id);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['exports'] });
      void queryClient.invalidateQueries({ queryKey: exportKeys.detail(variables.id) });
    },
  });
}
