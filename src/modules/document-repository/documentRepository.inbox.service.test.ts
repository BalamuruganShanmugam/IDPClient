import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/apiClient', () => ({
  requestJson: vi.fn(),
}));

import { requestJson } from '@/services/apiClient';
import { buildRepositoryFilterOptions, fetchDocumentRepositoryInbox } from './documentRepository.inbox.service';

beforeEach(() => {
  vi.mocked(requestJson).mockReset();
});

describe('fetchDocumentRepositoryInbox', () => {
  it('maps repository documents into business statuses', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      succeeded: true,
      message: 'Success',
      data: {
        items: [
          {
            documentId: 'DOC-2001',
            displayFileName: 'Statement-2001.pdf',
            documentType: 'Statement',
            documentStatus: 'Processing',
            currentStage: 'OCR',
            progress: 35,
            confidence: 0.88,
            source: 'Email',
            receivedAt: '2026-10-15T08:00:00.000Z',
            uploadedBy: 'Avery',
            tenantId: 'tenant-1',
            updatedAt: '2026-10-15T08:05:00.000Z',
          },
          {
            documentId: 'DOC-2002',
            displayFileName: 'Invoice-2002.pdf',
            documentType: 'Invoice',
            documentStatus: 'Review Required',
            currentStage: 'Validation Result',
            progress: 90,
            confidence: 0.71,
            source: 'Upload',
            receivedAt: '2026-10-15T09:00:00.000Z',
            uploadedBy: 'Blair',
            tenantId: 'tenant-1',
            updatedAt: '2026-10-15T09:10:00.000Z',
          },
        ],
      },
    });

    const page = await fetchDocumentRepositoryInbox({
      page: 1,
      pageSize: 10,
      searchText: '',
      status: 'All',
      sortBy: 'receivedAtDesc',
    });

    expect(page.items).toHaveLength(2);
    expect(page.items[0]?.repositoryStatus).toBe('ReviewRequired');
    expect(page.items[1]?.repositoryStatus).toBe('Processing');
    expect(page.metrics.needsReviewDocuments).toBe(1);
    expect(page.metrics.processingDocuments).toBe(1);
    expect(page.metrics.averageConfidence).toBe(80);
  });

  it('unwraps repository responses that place items under data.items', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      succeeded: true,
      message: 'Success',
      data: {
        items: [
          {
            documentId: 'DOC-3001',
            displayFileName: 'InsuranceClaim_sample.pdf',
            documentType: 'Insurance Claim',
            documentStatus: 'Completed',
            currentStage: 'Export',
            progress: 100,
            confidence: 0.95,
            source: 'Upload',
            receivedAt: '2026-10-15T10:00:00.000Z',
            uploadedBy: 'Casey',
            tenantId: 'tenant-1',
            updatedAt: '2026-10-15T10:05:00.000Z',
          },
        ],
      },
    });

    const page = await fetchDocumentRepositoryInbox({
      page: 1,
      pageSize: 10,
      searchText: '',
      status: 'All',
      sortBy: 'receivedAtDesc',
    });

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.documentId).toBe('DOC-3001');
    // The client never derives a schema from the type (S-005R 15.4): no server schemaName -> placeholder.
    expect(page.items[0]?.documentType).toBe('Insurance Claim');
    expect(page.items[0]?.schemaName).toBe('—');
    expect(page.items[0]?.assignedReviewer).toBe('Casey');
    expect(page.metrics.totalDocuments).toBe(1);
  });
});

describe('fetchDocumentRepositoryInbox metadata (S-005R 15.1, 15.4)', () => {
  const base = {
    displayFileName: 'a.pdf',
    documentStatus: 'Completed',
    currentStage: 'Export',
    progress: 100,
    source: 'Upload',
    receivedAt: '2026-10-15T10:00:00.000Z',
    uploadedBy: 'Casey',
    tenantId: 'tenant-1',
    updatedAt: '2026-10-15T10:05:00.000Z',
  };

  async function load(items: Array<Record<string, unknown>>) {
    vi.mocked(requestJson).mockResolvedValue({ succeeded: true, message: 'Success', data: { items } });
    return fetchDocumentRepositoryInbox({ page: 1, pageSize: 10, searchText: '', status: 'All', sortBy: 'receivedAtDesc' });
  }

  it('keeps confidence on the server 0.0 to 1.0 scale, unchanged', async () => {
    const page = await load([{ ...base, documentId: 'D1', documentType: 'Invoice', confidence: 0.62 }]);
    expect(page.items[0]?.confidence).toBe(0.62);
  });

  it('reads classificationConfidence from the server contract', async () => {
    const page = await load([{ ...base, documentId: 'D1', documentType: 'Invoice', classificationConfidence: 0.5 }]);
    expect(page.items[0]?.confidence).toBe(0.5);
  });

  it('does not turn a missing confidence into 0', async () => {
    const page = await load([{ ...base, documentId: 'D1', documentType: 'Invoice' }]);
    expect(page.items[0]?.confidence).toBeNull();
  });

  it('treats a confidence of 0 as a real value', async () => {
    const page = await load([{ ...base, documentId: 'D1', documentType: 'Unknown', classificationConfidence: 0 }]);
    expect(page.items[0]?.confidence).toBe(0);
  });

  it('exposes schema name and version through the formatter', async () => {
    const page = await load([
      { ...base, documentId: 'D1', documentType: 'Tax Document', schemaName: 'Tax Processing', schemaVersion: '1.0' },
      { ...base, documentId: 'D2', documentType: 'Invoice' },
    ]);
    expect(page.items[0]?.schemaName).toBe('Tax Processing');
    expect(page.items[0]?.schemaVersion).toBe('1.0');
    expect(page.items[1]?.schemaName).toBe('—');
    expect(page.items[1]?.schemaVersion).toBe('—');
  });

  it('does not invent a type for a missing documentType', async () => {
    const page = await load([{ ...base, documentId: 'D1' }]);
    expect(page.items[0]?.documentType).toBe('—');
  });

  it('averages only the confidences the server reported, as a whole percent', async () => {
    const page = await load([
      { ...base, documentId: 'D1', documentType: 'Invoice', classificationConfidence: 0.8 },
      { ...base, documentId: 'D2', documentType: 'Invoice' },
      { ...base, documentId: 'D3', documentType: 'Invoice', classificationConfidence: 0.6 },
    ]);
    expect(page.metrics.averageConfidence).toBe(70);
  });

  it('puts a document with no confidence last when sorting by confidence', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      succeeded: true,
      message: 'Success',
      data: { items: [
        { ...base, documentId: 'D1', documentType: 'Invoice' },
        { ...base, documentId: 'D2', documentType: 'Invoice', classificationConfidence: 0.4 },
        { ...base, documentId: 'D3', documentType: 'Invoice', classificationConfidence: 0.9 },
      ] },
    });
    const page = await fetchDocumentRepositoryInbox({ page: 1, pageSize: 10, searchText: '', status: 'All', sortBy: 'confidenceDesc' });
    expect(page.items.map((item) => item.documentId)).toEqual(['D3', 'D2', 'D1']);
  });

  it('keeps filtering by document type, including a custom type', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      succeeded: true,
      message: 'Success',
      data: { items: [
        { ...base, documentId: 'D1', documentType: 'Shipping Manifest' },
        { ...base, documentId: 'D2', documentType: 'Invoice' },
      ] },
    });
    const page = await fetchDocumentRepositoryInbox({ page: 1, pageSize: 10, searchText: '', status: 'All', sortBy: 'receivedAtDesc', documentType: 'Shipping Manifest' });
    expect(page.items.map((item) => item.documentId)).toEqual(['D1']);
  });
});

describe('IDP V1 statuses and export lifecycle', () => {
  const doc = (id: string, over: Record<string, unknown>) => ({
    documentId: id, displayFileName: `${id}.pdf`, documentType: 'Invoice', currentStage: 'Done', progress: 100, confidence: 0.9,
    source: 'Upload', receivedAt: '2026-10-15T09:00:00.000Z', uploadedBy: 'Blair', tenantId: 't', updatedAt: '2026-10-15T09:10:00.000Z', ...over,
  });
  const load = async (items: unknown[], params: Record<string, unknown> = {}) => {
    vi.mocked(requestJson).mockResolvedValue({ succeeded: true, data: { items } });
    return fetchDocumentRepositoryInbox({ page: 1, pageSize: 50, searchText: '', status: 'All', sortBy: 'receivedAtDesc', ...params } as never);
  };

  it('renders historical Ready as Review Required and never produces Ready', async () => {
    const page = await load([doc('A', { status: 'Ready' }), doc('B', { status: 'ReviewRequired' })]);
    expect(page.items.map((i) => i.repositoryStatus)).toEqual(['ReviewRequired', 'ReviewRequired']);
    expect(page.metrics.needsReviewDocuments).toBe(2);
  });

  it('recognises In Review and Rejected and counts them', async () => {
    const page = await load([doc('A', { status: 'InReview' }), doc('B', { status: 'Rejected' }), doc('C', { status: 'Completed' })]);
    expect(page.items.map((i) => i.repositoryStatus).sort()).toEqual(['Completed', 'InReview', 'Rejected']);
    expect(page.metrics).toMatchObject({ inReviewDocuments: 1, rejectedDocuments: 1, completedDocuments: 1 });
  });

  it('Completed + ExportFailed stays Completed (export is a separate lifecycle)', async () => {
    const page = await load([doc('A', { status: 'Completed', exportStatus: 'ExportFailed' })]);
    expect(page.items[0].repositoryStatus).toBe('Completed');
    expect(page.items[0].exportStatus).toBe('ExportFailed');
  });

  it('filters by export status alone and combined with document status', async () => {
    const items = [
      doc('A', { status: 'Completed', exportStatus: 'Exported' }),
      doc('B', { status: 'Completed', exportStatus: 'ExportFailed' }),
      doc('C', { status: 'ReviewRequired' }),
    ];
    expect((await load(items, { exportStatus: 'ExportFailed' })).items.map((i) => i.documentId)).toEqual(['B']);
    expect((await load(items, { exportStatus: 'NotExported' })).items.map((i) => i.documentId)).toEqual(['C']);
    expect((await load(items, { status: 'Completed', exportStatus: 'Exported' })).items.map((i) => i.documentId)).toEqual(['A']);
    expect((await load(items, { status: 'ReviewRequired', exportStatus: 'Exported' })).items).toEqual([]);
  });

  it('summarizes export statuses over all documents, ignoring the page filter', async () => {
    const items = [
      doc('A', { status: 'Completed', exportStatus: 'Exported' }), doc('B', { status: 'Completed', exportStatus: 'Queued' }),
      doc('C', { status: 'Completed', exportStatus: 'Exporting' }), doc('D', { status: 'Completed', exportStatus: 'ExportFailed' }),
      doc('E', { status: 'Completed' }),
    ];
    const page = await load(items, { exportStatus: 'Exported' });
    expect(page.metrics.exportSummary).toEqual({ Queued: 1, Exporting: 1, Exported: 1, ExportFailed: 1 });
  });

  it('uses the server status counts as a whole, not mixed with page-computed ones', async () => {
    // Page has 2 Processing rows, but the server says the repository holds 9 of them across all pages.
    const page = await load([doc('A', { status: 'Processing' }), doc('B', { status: 'Processing' })], {});
    vi.mocked(requestJson).mockResolvedValue({
      succeeded: true,
      data: { items: [doc('A', { status: 'Processing' }), doc('B', { status: 'Processing' })], metrics: { totalDocuments: 40, processingDocuments: 9, needsReviewDocuments: 12, completedDocuments: 15, rejectedDocuments: 4 } },
    });
    const withServer = await fetchDocumentRepositoryInbox({ page: 1, pageSize: 50, searchText: '', status: 'All', sortBy: 'receivedAtDesc' } as never);
    expect(page.metrics.processingDocuments).toBe(2); // no server metrics: counted from the loaded documents
    expect(withServer.metrics).toMatchObject({ totalDocuments: 40, processingDocuments: 9, needsReviewDocuments: 12, completedDocuments: 15, rejectedDocuments: 4 });
    // Statuses the server omitted are 0, not the page-computed figure (that would make the cards disagree).
    expect(withServer.metrics.inReviewDocuments).toBe(0);
    expect(withServer.metrics.failedDocuments).toBe(0);
  });

  it('falls back to counting the loaded documents only when the server sends no metrics at all', async () => {
    const page = await load([doc('A', { status: 'Completed' }), doc('B', { status: 'Rejected' }), doc('C', { status: 'InReview' })]);
    expect(page.metrics).toMatchObject({ totalDocuments: 3, completedDocuments: 1, rejectedDocuments: 1, inReviewDocuments: 1, processingDocuments: 0 });
  });

  it('shows a document that was approved or rejected with its new status after a refetch', async () => {
    const before = await load([doc('A', { status: 'InReview' })]);
    expect(before.items[0].repositoryStatus).toBe('InReview');
    const approved = await load([doc('A', { status: 'Completed' })]);
    expect(approved.items[0].repositoryStatus).toBe('Completed');
    const rejected = await load([doc('A', { status: 'Rejected' })]);
    expect(rejected.items[0].repositoryStatus).toBe('Rejected');
  });
});

describe('filtering across pages (server contract: GET /documents/repository returns the full view, no paging fields)', () => {
  const doc = (n: number, status: string, type: string) => ({
    documentId: `DOC-${String(n).padStart(3, '0')}`,
    displayFileName: `File-${n}.pdf`,
    documentType: type,
    documentStatus: status,
    currentStage: 'Validation Result',
    progress: 90,
    confidence: 0.9,
    source: 'Upload',
    receivedAt: `2026-10-15T${String(n % 24).padStart(2, '0')}:00:00.000Z`,
    uploadedBy: 'Avery',
    tenantId: 't',
    updatedAt: '2026-10-15T09:10:00.000Z',
  });
  // 25 documents: every 5th is Completed Invoice, the rest are Processing Statements.
  const all = Array.from({ length: 25 }, (_, i) => (i % 5 === 0 ? doc(i, 'Completed', 'Invoice') : doc(i, 'Processing', 'Statement')));
  const respond = () => vi.mocked(requestJson).mockResolvedValue({ succeeded: true, data: { items: all, totalCount: all.length, lastUpdated: null } });
  const base = { page: 1, pageSize: 10, searchText: '', status: 'All' as const, sortBy: 'receivedAtDesc' as const };

  it('applies the filter to every document, not just the visible page', async () => {
    respond();
    const page = await fetchDocumentRepositoryInbox({ ...base, status: 'Completed', pageSize: 2 });
    expect(page.totalItems).toBe(5);
    expect(page.pageCount).toBe(3);
    expect(page.items).toHaveLength(2);
    expect(page.items.every((d) => d.repositoryStatus === 'Completed')).toBe(true);
  });

  it('pages through filtered results and finds matches that sit beyond the first page of the full list', async () => {
    respond();
    const last = await fetchDocumentRepositoryInbox({ ...base, status: 'Completed', pageSize: 2, page: 3 });
    expect(last.items).toHaveLength(1);
    const typed = await fetchDocumentRepositoryInbox({ ...base, documentType: 'Invoice', pageSize: 3, page: 2 });
    expect(typed.totalItems).toBe(5);
    expect(typed.items).toHaveLength(2);
  });

  it('keeps the status counts for the whole list while a filter is active', async () => {
    respond();
    const page = await fetchDocumentRepositoryInbox({ ...base, status: 'Completed' });
    expect(page.metrics.completedDocuments).toBe(5);
    expect(page.metrics.processingDocuments).toBe(20);
    expect(page.metrics.totalDocuments).toBe(25);
  });
});

describe('buildRepositoryFilterOptions (Documents filters)', () => {
  it('lists each type, schema and raw source once, sorted, without blanks or the missing placeholder', () => {
    const options = buildRepositoryFilterOptions([
      { documentType: 'Invoice', schemaName: 'Invoice Processing', source: 'bold-idp-web' },
      { documentType: 'Bank Statement', schemaName: '—', source: 'EmailInbox' },
      { documentType: 'Invoice', schemaName: 'Invoice Processing', source: '' },
      { documentType: '—', schemaName: 'Receipts', source: 'bold-idp-web' },
    ]);
    expect(options).toEqual({
      documentTypes: ['Bank Statement', 'Invoice'],
      schemaNames: ['Invoice Processing', 'Receipts'],
      sources: ['bold-idp-web', 'EmailInbox'],
    });
  });

  it('is built from every loaded document, not only the current page or filter', async () => {
    const doc = (id: string, documentType: string, source: string) => ({ documentId: id, displayFileName: `${id}.pdf`, documentType, documentStatus: 'Processing', source, receivedAt: '2026-10-15T08:00:00.000Z', updatedAt: '2026-10-15T08:00:00.000Z', uploadedBy: 'A', tenantId: 't' });
    vi.mocked(requestJson).mockResolvedValue({ data: { items: [doc('A', 'Invoice', 'bold-idp-web'), doc('B', 'Receipt', 'EmailInbox')] } });
    const result = await fetchDocumentRepositoryInbox({ page: 1, pageSize: 10, documentType: 'Invoice' });
    expect(result.items.map((i) => i.documentId)).toEqual(['A']);
    expect(result.filterOptions?.documentTypes).toEqual(['Invoice', 'Receipt']);
    expect(result.filterOptions?.sources).toEqual(['bold-idp-web', 'EmailInbox']);
  });
});
