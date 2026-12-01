import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('@/services/apiClient', () => ({
  requestJson: vi.fn(),
}));

import { requestJson } from '@/services/apiClient';
import { applyClassificationOverride, getDocumentClassification } from './classification.service';

beforeEach(() => {
  vi.mocked(requestJson).mockReset();
});

describe('classification service', () => {
  it('unwraps API responses when loading a document classification', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      data: {
        documentId: 'INV001',
        documentName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        confidence: 98,
        classificationModel: 'EnterpriseClassifier',
        classificationVersion: '2026.10',
        classificationStatus: 'Completed',
        classifiedAt: '2026-10-15T10:00:00.000Z',
        allowOverride: true,
        candidateClasses: ['Invoice', 'Receipt'],
      },
    });

    const result = await getDocumentClassification('INV001');

    expect(result.documentId).toBe('INV001');
    expect(result.documentType).toBe('Invoice');
    expect(result.candidateClasses).toEqual(['Invoice', 'Receipt']);
    expect(vi.mocked(requestJson)).toHaveBeenCalledTimes(1);
  });

  it('posts a document type override using the classification endpoint', async () => {
    vi.mocked(requestJson).mockResolvedValue({
      item: {
        documentId: 'INV001',
        documentName: 'invoice-1001.pdf',
        documentType: 'Purchase Order',
        confidence: 91,
        classificationModel: 'EnterpriseClassifier',
        classificationVersion: '2026.10',
        classificationStatus: 'Override Applied',
        classifiedAt: '2026-10-15T10:05:00.000Z',
        allowOverride: true,
        candidateClasses: ['Purchase Order'],
      },
    });

    const result = await applyClassificationOverride('INV001', 'Purchase Order');

    expect(result.documentType).toBe('Purchase Order');
    expect(vi.mocked(requestJson)).toHaveBeenCalledWith('/api/v1/documents/INV001/classification/override', {
      method: 'POST',
      body: JSON.stringify({ documentType: 'Purchase Order' }),
    });
  });
});