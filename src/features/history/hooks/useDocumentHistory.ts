import { useQuery } from '@tanstack/react-query';
import { getDocumentHistory } from '../services/historyApi';
import type { DocumentHistoryEvent, HistoryFilterState } from '../types/HistoryModels';

const hasServerFilter = (f: Partial<HistoryFilterState>) => Boolean(f.category || f.performedBy || f.eventType || f.from || f.to);

/**
 * The single history hook. Keyed by documentId + server filters, so switching document or
 * filter never shows stale or cross-document events. Filters are sent to the server.
 */
export function useDocumentHistory(documentId: string | undefined, filters: Partial<HistoryFilterState> = {}, enabled = true) {
  const on = Boolean(documentId) && enabled;
  // Unfiltered baseline: totals, summary and filter options.
  const all = useQuery<DocumentHistoryEvent[]>({
    queryKey: ['history', documentId, {}],
    enabled: on,
    staleTime: 0,
    queryFn: () => getDocumentHistory(documentId as string),
  });
  const filtered = hasServerFilter(filters);
  const scoped = useQuery<DocumentHistoryEvent[]>({
    queryKey: ['history', documentId, { c: filters.category, p: filters.performedBy, e: filters.eventType, f: filters.from, t: filters.to }],
    enabled: on && filtered,
    staleTime: 0,
    queryFn: () => getDocumentHistory(documentId as string, filters),
  });
  const active = filtered ? scoped : all;
  return {
    allEvents: all.data ?? [],
    events: active.data ?? [],
    isLoading: (all.isPending && all.fetchStatus !== 'idle') || (filtered && scoped.isPending && scoped.fetchStatus !== 'idle'),
    isFetching: active.isFetching,
    isError: active.isError,
    refetch: () => { void all.refetch(); if (filtered) void scoped.refetch(); },
  };
}
