import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/apiClient', () => ({
  isServerApiConfigured: vi.fn(() => false),
  requestJson: vi.fn(),
}));

import { getProcessingStatus } from '../processingStatus.service';

describe('getProcessingStatus', () => {
  it('returns the mocked processing status record for a known document', async () => {
    const record = await getProcessingStatus('INV001');

    expect(record.documentId).toBe('INV001');
    expect(record.status).toBe('Completed');
    expect(record.stages.at(-1)?.label).toBe('Workflow / Approval');
  });

  it('unwraps the server envelope before validating the processing status contract', async () => {
    const { requestJson, isServerApiConfigured } = await import('@/services/apiClient');
    vi.mocked(isServerApiConfigured).mockReturnValue(true);
    vi.mocked(requestJson).mockResolvedValueOnce({
      succeeded: true,
      message: 'Success',
      correlationId: 'corr-1',
      data: {
        documentId: 'INV001',
        documentName: 'invoice-1001.pdf',
        currentStage: 'Workflow / Approval',
        status: 'Completed',
        progress: 100,
        confidence: 96,
        startTime: '2026-10-11T09:30:00.000Z',
        lastUpdated: '2026-10-11T10:15:00.000Z',
        durationLabel: '45m',
        messages: ['OCR complete', 'Validation passed'],
        stages: [
          { key: 'Upload', label: 'Upload', state: 'completed' },
          { key: 'Workflow / Approval', label: 'Workflow / Approval', state: 'completed' },
        ],
        metrics: {
          ocrConfidence: 95,
          classificationConfidence: 94,
          extractionConfidence: 96,
          validationStatus: 'Passed',
        },
      },
      errors: [],
    });

    const record = await getProcessingStatus('INV001');

    expect(record.documentId).toBe('INV001');
    expect(record.status).toBe('Completed');
  });

  it('accepts the raw processing status response contract from the server', async () => {
    const { requestJson, isServerApiConfigured } = await import('@/services/apiClient');
    vi.mocked(isServerApiConfigured).mockReturnValue(true);
    vi.mocked(requestJson).mockResolvedValueOnce({
      documentId: '3d51a9cd-2bae-4ade-a466-bcb5cd064219',
      documentName: 'InsuranceClaim_sample.pdf',
      currentStage: 'ExtractionCompleted',
      status: 'Completed',
      progress: 100,
      confidence: 96,
      startTime: '2026-10-15T12:08:57.2391769Z',
      lastUpdated: '2026-10-15T12:08:57.5005385Z',
      durationLabel: '0s',
      messages: [],
      stages: [],
      metrics: {
        ocrConfidence: 95,
        classificationConfidence: 94,
        extractionConfidence: 96,
        validationStatus: 'Passed',
      },
    });

    const record = await getProcessingStatus('3d51a9cd-2bae-4ade-a466-bcb5cd064219');

    expect(record.documentId).toBe('3d51a9cd-2bae-4ade-a466-bcb5cd064219');
    expect(record.documentName).toBe('InsuranceClaim_sample.pdf');
    expect(record.status).toBe('Completed');
  });

  it('fills missing processing status collections from the local fallback record', async () => {
    const { requestJson, isServerApiConfigured } = await import('@/services/apiClient');
    vi.mocked(isServerApiConfigured).mockReturnValue(true);
    vi.mocked(requestJson).mockResolvedValueOnce({
      documentId: '3d51a9cd-2bae-4ade-a466-bcb5cd064219',
      documentName: 'InsuranceClaim_sample.pdf',
      currentStage: 'ExtractionCompleted',
      status: 'Completed',
      progress: 100,
      confidence: 96,
      startTime: '2026-10-15T12:08:57.2391769Z',
      lastUpdated: '2026-10-15T12:08:57.5005385Z',
      durationLabel: '0s',
      messages: [],
    });

    const record = await getProcessingStatus('3d51a9cd-2bae-4ade-a466-bcb5cd064219');

    expect(record.stages.length).toBeGreaterThan(0);
    expect(record.metrics).toBeDefined();
  });
});
