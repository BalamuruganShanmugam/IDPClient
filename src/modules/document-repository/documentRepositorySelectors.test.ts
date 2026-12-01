import { describe, expect, it } from 'vitest';
import { mockDocuments } from '@/services/mockData';
import { buildDocumentClassificationRoute, buildDocumentExtractionRoute, buildDocumentReviewRoute, buildDocumentStatusRoute, buildDocumentViewerRoute, buildDocumentWorkspaceRoute } from './routes';
import { selectRepositoryMetrics, selectRepositoryPageViewModel } from './documentRepositorySelectors';

const baseState = {
  documentRepository: {
    items: mockDocuments.map((document) => ({
      documentId: document.documentId,
      displayFileName: document.displayFileName ?? document.fileName,
      documentType: document.documentType ?? 'Document',
        documentStatus: document.documentStatus ?? document.status,
        currentStage: document.currentStage ?? document.workflowStage ?? 'Document Registered',
        progress: document.progress ?? 50,
        status: document.status,
        workflowStage: document.workflowStage ?? 'Document Registered',
      confidence: document.confidence,
      source: document.source ?? 'Upload',
      receivedAt: document.receivedAt ?? '2026-10-11T09:30:00.000Z',
      uploadedBy: document.uploadedBy ?? 'John',
      tenantId: document.tenantId ?? 'tenant-1',
      updatedAt: document.updatedAt ?? document.receivedAt ?? '2026-10-11T09:30:00.000Z',
    })),
    loading: false,
    error: null,
    filters: {
      searchText: '',
      status: 'All',
      documentType: 'All',
      workflowStage: 'All',
      source: 'All',
    },
    sortBy: 'receivedAtDesc',
    page: 1,
    pageSize: 2,
    dialog: { kind: 'none' },
    selection: {},
  },
} as const;

describe('document repository selectors', () => {
  it('builds route helpers', () => {
    expect(buildDocumentWorkspaceRoute('INV001')).toBe('/documents/INV001');
    expect(buildDocumentViewerRoute('INV001')).toBe('/documents/INV001/viewer');
    expect(buildDocumentStatusRoute('INV001')).toBe('/documents/INV001/status');
    expect(buildDocumentClassificationRoute('INV001')).toBe('/documents/INV001/classification');
    expect(buildDocumentExtractionRoute('INV001')).toBe('/documents/INV001/extraction');
    expect(buildDocumentReviewRoute('INV001')).toBe('/documents/INV001/review');
  });

  it('calculates repository metrics and paginated rows', () => {
    const metrics = selectRepositoryMetrics(baseState as never);
    expect(metrics.totalDocuments).toBe(mockDocuments.length);
    expect(metrics.completedDocuments).toBe(1);
    expect(metrics.failedDocuments).toBe(1);

    const pageViewModel = selectRepositoryPageViewModel(baseState as never);
    expect(pageViewModel.page).toBe(1);
    expect(pageViewModel.pageCount).toBeGreaterThanOrEqual(1);
    expect(pageViewModel.items).toHaveLength(2);
  });

  it('filters by search text', () => {
    const state = {
      ...baseState,
      documentRepository: {
        ...baseState.documentRepository,
        filters: {
          ...baseState.documentRepository.filters,
          searchText: 'invoice-1001',
        },
      },
    };

    const pageViewModel = selectRepositoryPageViewModel(state as never);
    expect(pageViewModel.items).toHaveLength(1);
    expect(pageViewModel.items[0]?.displayFileName).toBe('invoice-1001.pdf');
  });

  it('sorts by display file name', () => {
    const state = {
      ...baseState,
      documentRepository: {
        ...baseState.documentRepository,
        sortBy: 'nameAsc',
      },
    };

    const pageViewModel = selectRepositoryPageViewModel(state as never);
    expect(pageViewModel.items[0]?.displayFileName).toBe('bill-426.pdf');
  });
});
