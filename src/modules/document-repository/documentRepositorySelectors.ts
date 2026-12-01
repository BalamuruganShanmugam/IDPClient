import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/store';
import type { RepositoryDocument, RepositoryMetrics, RepositoryPageViewModel } from './types';

const selectRepositoryState = (state: RootState) => state.documentRepository;

const orderDocuments = (items: RepositoryDocument[], sortKey: string) => {
  const sorted = [...items];

  sorted.sort((left, right) => {
    switch (sortKey) {
      case 'receivedAtAsc':
        return left.receivedAt.localeCompare(right.receivedAt);
      case 'confidenceAsc':
        return left.confidence - right.confidence;
      case 'confidenceDesc':
        return right.confidence - left.confidence;
      case 'nameAsc':
        return left.displayFileName.localeCompare(right.displayFileName);
      case 'receivedAtDesc':
      default:
        return right.receivedAt.localeCompare(left.receivedAt);
    }
  });

  return sorted;
};

const filterDocuments = (items: RepositoryDocument[], filters: ReturnType<typeof selectRepositoryState>['filters']) => items.filter((document) => {
  const searchText = filters.searchText.trim().toLowerCase();
  const matchesSearch = !searchText || document.displayFileName.toLowerCase().includes(searchText);
  const matchesStatus = filters.status === 'All' || document.documentStatus === filters.status;
  const matchesType = filters.documentType === 'All' || document.documentType === filters.documentType;
  const matchesStage = filters.workflowStage === 'All' || document.currentStage === filters.workflowStage;
  const matchesSource = filters.source === 'All' || document.source === filters.source;

  return matchesSearch && matchesStatus && matchesType && matchesStage && matchesSource;
});

export const selectRepositoryDocuments = createSelector(selectRepositoryState, (state) => state.items);
export const selectRepositoryFilters = createSelector(selectRepositoryState, (state) => state.filters);
export const selectRepositoryDialog = createSelector(selectRepositoryState, (state) => state.dialog);
export const selectRepositorySelection = createSelector(selectRepositoryState, (state) => state.selection);
export const selectRepositorySortBy = createSelector(selectRepositoryState, (state) => state.sortBy);
export const selectRepositoryLoading = createSelector(selectRepositoryState, (state) => state.loading);
export const selectRepositoryError = createSelector(selectRepositoryState, (state) => state.error);
export const selectRepositoryPagination = createSelector(selectRepositoryState, (state) => ({ page: state.page, pageSize: state.pageSize }));

export const selectRepositoryFilteredDocuments = createSelector([selectRepositoryDocuments, selectRepositoryFilters, selectRepositorySortBy], (items, filters, sortKey) => orderDocuments(filterDocuments(items, filters), sortKey));

export const selectRepositoryMetrics = createSelector(selectRepositoryDocuments, (items): RepositoryMetrics => ({
  totalDocuments: items.length,
  uploadedDocuments: items.filter((item) => item.documentStatus === 'Uploaded').length,
  processingDocuments: items.filter((item) => item.documentStatus === 'Queued' || item.documentStatus === 'Processing').length,
  reviewReadyDocuments: items.filter((item) => item.currentStage === 'Review Workbench' || item.currentStage === 'Workflow / Approval').length,
  completedDocuments: items.filter((item) => item.documentStatus === 'Completed').length,
  failedDocuments: items.filter((item) => item.documentStatus === 'Failed').length,
}));

export const selectSelectedRepositoryDocument = createSelector([selectRepositoryDocuments, selectRepositorySelection], (items, selection) => items.find((item) => item.documentId === selection.selectedDocumentId) ?? items[0] ?? null);

export const selectRepositoryPageViewModel = createSelector(
  [selectRepositoryFilteredDocuments, selectRepositoryMetrics, selectRepositoryPagination],
  (items, metrics, pagination): RepositoryPageViewModel => {
    const start = (pagination.page - 1) * pagination.pageSize;
    const pageItems = items.slice(start, start + pagination.pageSize);

    return {
      items: pageItems,
      metrics,
      totalItems: items.length,
      pageCount: Math.max(1, Math.ceil(items.length / pagination.pageSize)),
      page: pagination.page,
      pageSize: pagination.pageSize,
    };
  },
);
