import { useEffect, useRef } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchDocumentRepositoryInbox } from './documentRepository.inbox.service';
import { isActiveLifecycleState, toLifecycleState } from '@/models/LifecycleState';
import { STATUS_POLL_INTERVAL_MS } from '@/hooks/useDocumentStatusQuery';
import { reportDocumentStatuses } from '@/services/liveDocumentActivity';
import type { RepositoryBusinessStatus, RepositorySortKey, RepositoryInboxViewModel } from './types';

export type RepositoryInboxQueryState = {
  page: number;
  pageSize: number;
  searchText: string;
  status: 'All' | RepositoryBusinessStatus;
  sortBy: RepositorySortKey;
  source: 'All' | string;
  documentType: 'All' | string;
  schemaName?: 'All' | string;
  exportStatus?: 'All' | string;
  confidenceBand: 'All' | 'High' | 'Medium' | 'Low';
  assignedReviewer: 'All' | string;
};

export const documentRepositoryInboxQueryKeys = {
  list: (query: RepositoryInboxQueryState) => ['documents', 'repository', query.page, query.pageSize, query.searchText, query.status, query.sortBy, query.source, query.documentType, query.schemaName, query.exportStatus, query.confidenceBand, query.assignedReviewer] as const,
};

export function useDocumentRepositoryInboxQuery(query: RepositoryInboxQueryState) {
  const queryClient = useQueryClient();
  const lastStatuses = useRef<string>();
  const result = useQuery<RepositoryInboxViewModel>({
    queryKey: documentRepositoryInboxQueryKeys.list(query),
    queryFn: async () => {
      const inbox = await fetchDocumentRepositoryInbox(query);
      reportDocumentStatuses(inbox.items);
      return inbox;
    },
    staleTime: 30_000,
    // Keep showing the previous result while a new filter/page loads, so the grid does not blank out and flash.
    placeholderData: keepPreviousData,
    refetchInterval: (current) => (
      current.state.data?.items.some((item) => isActiveLifecycleState(toLifecycleState(item.documentStatus, item.currentStage)))
        ? STATUS_POLL_INTERVAL_MS
        : false
    ),
  });

  // The sidebar review badge reads the review queue API, which has no knowledge of repository polling.
  // Refresh it whenever the observed document statuses change (e.g. Processing -> Review Required).
  const items = result.data?.items;
  useEffect(() => {
    if (!items) return;
    const signature = items.map((item) => `${item.documentId}:${item.documentStatus}`).join('|');
    if (lastStatuses.current === signature) return;
    lastStatuses.current = signature;
    void queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
    void queryClient.invalidateQueries({ queryKey: ['reviews'] });
  }, [items, queryClient]);

  return result;
}
