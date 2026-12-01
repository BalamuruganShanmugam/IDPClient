import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchReviewWorkspace, ReviewWorkspaceApiError } from './reviewWorkspace.service';

describe('fetchReviewWorkspace', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('maps the review workspace payload', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      document: {
        documentId: 'DOC001',
        documentName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        source: 'Upload',
        createdBy: 'John',
        createdAt: '2026-10-15T09:30:00.000Z',
        tenantId: 'tenant-1',
        pageCount: 3,
      },
      lifecycle: {
        businessStatus: 'Needs Review',
        currentStage: 'Review Workspace',
        progress: 86,
        lastUpdated: '2026-10-15T09:45:00.000Z',
      },
      classificationSummary: {
        documentType: 'Invoice',
        classificationConfidence: 93,
        classificationModel: 'Bold Classifier',
      },
      extractionFields: [
        {
          fieldName: 'Vendor Name',
          fieldValue: 'Northwind',
          confidence: 96,
          pageNumber: 1,
          validationStatus: 'Valid',
        },
        {
          fieldName: 'Invoice Number',
          fieldValue: 'INV-1001',
          confidence: 86,
          pageNumber: 1,
          validationStatus: 'Warning',
        },
      ],
      permissions: {
        canView: true,
        canDownload: false,
        canReview: false,
        canApprove: false,
        canReject: false,
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));

    const result = await fetchReviewWorkspace('DOC001');

    expect(result.document.documentId).toBe('DOC001');
    expect(result.extractionSummary.fieldCount).toBe(2);
    expect(result.extractionSummary.highConfidenceFields).toBe(1);
    expect(result.permissions.canDownload).toBe(false);
  });

  it('throws a typed error on non-OK responses', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403, headers: { 'Content-Type': 'application/json' } })));

    await expect(fetchReviewWorkspace('DOC001')).rejects.toBeInstanceOf(ReviewWorkspaceApiError);
  });
});
