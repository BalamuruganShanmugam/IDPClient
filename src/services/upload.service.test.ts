import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/apiClient', () => ({
  isServerApiConfigured: vi.fn(() => false),
  requestMultipart: vi.fn(),
}));

vi.mock('@/services/document.service', () => ({
  notifyDocumentRepositoryChanged: vi.fn(),
}));

vi.mock('@/services/mockData', async () => {
  const actual = await vi.importActual<typeof import('@/services/mockData')>('@/services/mockData');
  return {
    ...actual,
    addMockDocument: vi.fn(),
  };
});

import { requestMultipart } from '@/services/apiClient';
import { mockDocuments, setMockDocuments } from '@/services/mockData';
import { uploadDocument } from './upload.service';

const originalMockDocuments = [...mockDocuments];

beforeEach(() => {
  vi.mocked(requestMultipart).mockReset();
  setMockDocuments([...originalMockDocuments]);
});

describe('uploadDocument', () => {
  it('returns an uploaded document in the mock fallback flow', async () => {
    const file = new File(['invoice'], 'invoice-1002.pdf', { type: 'application/pdf' });
    vi.mocked(requestMultipart).mockResolvedValue({
      uploadId: 'upl_123',
      documentId: 'UPL1002',
      status: 'completed',
      message: 'Document uploaded successfully.',
    });

    const result = await uploadDocument({ file });

    expect(result.uploadId).toBe('upl_123');
    expect(result.document.status).toBe('Completed');
    expect(result.document.fileName).toBe('invoice-1002.pdf');
  });

  it('increments the file name when the same document already exists', async () => {
    const file = new File(['invoice'], 'invoice-1001.pdf', { type: 'application/pdf' });
    setMockDocuments([
      ...originalMockDocuments,
      {
        documentId: 'DUP001',
        fileName: 'invoice-1001.pdf',
        displayFileName: 'invoice-1001.pdf',
        confidence: 90,
        status: 'Completed',
        tenantId: '8f2b1b2a-1fb5-4e1f-9c1f-7f1e5f4d2c01',
      },
    ]);
    vi.mocked(requestMultipart).mockResolvedValue({
      uploadId: 'upl_456',
      documentId: 'UPL1003',
      status: 'completed',
      message: 'Document uploaded successfully.',
    });

    const result = await uploadDocument({ file });
    const [, formData] = vi.mocked(requestMultipart).mock.calls[0];

    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get('fileName')).toBe('invoice-1001 (1).pdf');
    expect(result.document.fileName).toBe('invoice-1001 (1).pdf');
    expect(result.document.displayFileName).toBe('invoice-1001 (1).pdf');
  });
});
