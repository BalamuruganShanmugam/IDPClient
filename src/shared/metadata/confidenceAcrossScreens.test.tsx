// One server value, three screens: Home, Documents grid and Review queue must print the same confidence per document.
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Documents as the server returns them. Note the mix: some carry classificationConfidence, some only confidence,
// some only extractionConfidence, and `confidence` can disagree with the classification value.
const SERVER_DOCS = [
  { documentId: 'D1', fileName: 'ID_Card.pdf', displayFileName: 'ID_Card.pdf', documentType: 'ID', status: 'ReviewRequired', documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted', progress: 100, source: 'Upload', receivedAt: '2026-11-13T10:00:00Z', uploadedBy: 'John', tenantId: 't', updatedAt: '2026-11-13T10:05:00Z', classificationConfidence: 0.98, confidence: 0.6 },
  { documentId: 'D2', fileName: '01_invoice.png', displayFileName: '01_invoice.png', documentType: 'Invoice', status: 'ReviewRequired', documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted', progress: 100, source: 'Upload', receivedAt: '2026-11-13T10:00:00Z', uploadedBy: 'John', tenantId: 't', updatedAt: '2026-11-13T10:05:00Z', confidence: 0.6 },
  { documentId: 'D3', fileName: 'Receipt.pdf', displayFileName: 'Receipt.pdf', documentType: 'Receipt', status: 'Completed', documentStatus: 'Completed', currentStage: 'Done', progress: 100, source: 'Upload', receivedAt: '2026-11-13T10:00:00Z', uploadedBy: 'John', tenantId: 't', updatedAt: '2026-11-13T10:05:00Z', extractionConfidence: 0.9 },
  { documentId: 'D4', fileName: 'NoScore.pdf', displayFileName: 'NoScore.pdf', documentType: 'Doc', status: 'Completed', documentStatus: 'Completed', currentStage: 'Done', progress: 100, source: 'Upload', receivedAt: '2026-11-13T10:00:00Z', uploadedBy: 'John', tenantId: 't', updatedAt: '2026-11-13T10:05:00Z' },
];
const EXPECTED: Record<string, string> = { 'ID_Card.pdf': '98%', '01_invoice.png': '60%', 'Receipt.pdf': '90%', 'NoScore.pdf': 'Not Available' };

vi.mock('@/services/document.service', () => ({
  getDashboardDocuments: vi.fn(async () => SERVER_DOCS),
  subscribeToDocumentRepositoryChanges: vi.fn(() => () => undefined),
  notifyDocumentRepositoryChanged: vi.fn(),
}));
vi.mock('@/services/apiClient', () => ({
  isServerApiConfigured: () => true,
  // Home also asks for its metrics; only the document list matters here.
  requestJson: vi.fn(async (path: string) => (path.includes('/monitor/pipeline') ? [] : path.includes('/analytics/') ? {} : { succeeded: true, data: { items: SERVER_DOCS } })),
  errorText: (e: unknown) => String(e),
}));

import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage';
import { fetchDocumentRepositoryInbox } from '@/modules/document-repository/documentRepository.inbox.service';
import { toQueueItemViewModel } from '@/features/review-workspace/mappers/reviewMappers';
import { renderConfidenceCell } from '@/features/review-workspace/pages/ReviewQueuePage';
import { ConfidenceText } from '@/shared/metadata';
import type { ReviewQueueItem } from '@/features/review-workspace/types/review';

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

describe('the same confidence on Home, Documents and Review', () => {
  it('Home page: the "Needs your attention" list uses the server value', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DashboardPage /></MemoryRouter>
      </QueryClientProvider>,
    );
    const list = (await screen.findByText('Needs your attention')).closest('.card') as HTMLElement;
    // S-011: Home lists only documents that need review (and failed ones); completed documents are not shown.
    const reviewNames = SERVER_DOCS.filter((d) => d.status === 'ReviewRequired').map((d) => d.displayFileName);
    for (const [name, text] of Object.entries(EXPECTED).filter(([name]) => reviewNames.includes(name))) {
      const row = within(list).getByText(name).closest('.li') as HTMLElement;
      const expected = text === 'Not Available' ? 'Confidence not available' : `${text} confident`;
      expect(row).toHaveTextContent(expected);
    }
  });

  it('Documents grid: each row renders the server value through ConfidenceText', async () => {
    const page = await fetchDocumentRepositoryInbox({ page: 1, pageSize: 50, searchText: '', status: 'All', sortBy: 'receivedAtDesc' } as never);
    for (const row of page.items) {
      const { container, unmount } = render(<ConfidenceText value={row.confidence} />);
      expect(container).toHaveTextContent(EXPECTED[row.displayFileName]);
      unmount();
    }
  });

  it('Review queue: each row renders the same value for the same document', () => {
    for (const doc of SERVER_DOCS) {
      const item = { reviewId: `R-${doc.documentId}`, documentName: doc.displayFileName, reviewReason: 'LowConfidence', issueCount: 0, reviewStatus: 'NeedsReview', updatedAt: doc.updatedAt, classificationConfidence: (doc as { classificationConfidence?: number }).classificationConfidence, confidence: (doc as { confidence?: number }).confidence, extractionConfidence: (doc as { extractionConfidence?: number }).extractionConfidence } as unknown as ReviewQueueItem;
      const { container, unmount } = render(<>{renderConfidenceCell(toQueueItemViewModel(item))}</>);
      expect(container).toHaveTextContent(EXPECTED[doc.displayFileName] === 'Not Available' ? 'Not Available' : EXPECTED[doc.displayFileName]);
      unmount();
    }
  });
});
