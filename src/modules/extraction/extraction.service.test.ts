import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/apiClient', () => ({
  requestJson: vi.fn(),
}));

import { requestJson } from '@/services/apiClient';
import { getDocumentExtraction } from './extraction.service';

beforeEach(() => {
  vi.mocked(requestJson).mockReset();
});

describe('extraction service', () => {
  it('unwraps API responses when loading a document extraction', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      data: {
        documentId: 'DOC001',
        documentName: 'InsuranceClaim.pdf',
        documentType: 'InsuranceClaim',
        documentStatus: 'Processing',
        currentStage: 'ExtractionCompleted',
        progress: 85,
        overallConfidence: 96.2,
        extractedAt: '2026-10-15T10:00:00.000Z',
        extractionEngine: 'Bold-IDP',
        extractionVersion: '1.0',
        fields: [
          {
            fieldName: 'Claim Number',
            fieldValue: 'CLM-1001',
            confidence: 99.5,
            pageNumber: 1,
            source: 'OCR',
            validationStatus: 'Pending',
            boundingBoxReference: 'page-1-box-7',
          },
        ],
      },
    });

    const result = await getDocumentExtraction('DOC001');

    expect(result.documentId).toBe('DOC001');
    expect(result.fields).toHaveLength(1);
    expect(result.fields[0].fieldName).toBe('Claim Number');
    expect(vi.mocked(requestJson)).toHaveBeenCalledWith('/api/v1/documents/DOC001/extraction');
  });

  it('rejects missing document identifiers', async () => {
    await expect(getDocumentExtraction('')).rejects.toThrow('Document id is required');
  });
});
