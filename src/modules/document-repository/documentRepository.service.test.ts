import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('@/services/apiClient', () => ({
  isServerApiConfigured: vi.fn(() => true),
  requestJson: vi.fn(),
}));

vi.mock('@/services/document.service', () => ({
  getDashboardDocuments: vi.fn(),
  notifyDocumentRepositoryChanged: vi.fn(),
  refreshDocumentRepository: vi.fn(),
  subscribeToDocumentRepositoryChanges: vi.fn(),
}));

import { requestJson } from '@/services/apiClient';
import { fetchRepositoryDocuments } from './documentRepository.service';

beforeEach(() => {
  vi.mocked(requestJson).mockReset();
});

describe('fetchRepositoryDocuments', () => {
  it('maps API documents without relying on local mock arrays', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      succeeded: true,
      message: 'Success',
      data: [
        {
          documentId: 'UPL100',
          fileName: 'uploaded-invoice.pdf',
          displayFileName: 'Uploaded Invoice 2026.pdf',
          documentType: 'Invoice',
          status: 'Uploaded',
          documentStatus: 'Uploaded',
          currentStage: 'Document Registered',
          progress: 5,
          workflowStage: 'Document Registered',
          confidence: 92,
          source: 'Upload',
          receivedAt: '2026-10-15T08:00:00.000Z',
          uploadedBy: 'John',
          tenantId: '8f2b1b2a-1fb5-4e1f-9c1f-7f1e5f4d2c01',
          updatedAt: '2026-10-15T08:00:00.000Z',
        },
      ],
      errors: [],
    });

    const documents = await fetchRepositoryDocuments();

    expect(documents).toHaveLength(1);
    expect(documents[0]?.documentId).toBe('UPL100');
    expect(documents[0]?.displayFileName).toBe('Uploaded Invoice 2026.pdf');
    expect(documents[0]?.documentStatus).toBe('Uploaded');
    expect(documents[0]?.currentStage).toBe('Document Registered');
    expect(vi.mocked(requestJson)).toHaveBeenCalledTimes(1);
  });
});
