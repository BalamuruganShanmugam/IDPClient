import { describe, expect, it } from 'vitest';
import { buildLifecycleSteps } from '@/shared/components/lifecycle/lifecycleSteps';
import { toLifecycleState } from '@/models/LifecycleState';
import { flattenWorkspacePayload } from './workspacePayload';

// Shape of a real GET /api/v1/documents/{id}/workspace response.
const real = {
  metadata: {
    documentId: '10f49e17-49ca-4d74-ae0c-ea905b6efd90', displayFileName: 'a.pdf', documentName: 'a.pdf', documentType: 'application/pdf',
    documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted', progress: 100,
    createdBy: '4d2c9b6a-7c40-4e6f-98c2-1fd3f8fba102', createdAt: '2026-10-30T17:16:09.9753935Z',
    uploadedAtUtc: '2026-10-30T17:16:09.9753624+00:00', updatedAtUtc: '2026-10-30T17:47:31.4969021+00:00',
    viewerUrl: '/api/v1/documents/10f49e17/file',
  },
  summary: { documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted', progress: 100, overallConfidence: 85.4 },
};

describe('flattenWorkspacePayload', () => {
  it('lifts status, stage, progress and dates out of metadata/summary', () => {
    const flat = flattenWorkspacePayload(real);
    expect(flat).toMatchObject({
      documentId: '10f49e17-49ca-4d74-ae0c-ea905b6efd90', documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted', progress: 100,
      displayFileName: 'a.pdf', uploadedAt: '2026-10-30T17:16:09.9753624+00:00', updatedAt: '2026-10-30T17:47:31.4969021+00:00', confidence: 85.4,
    });
  });

  it('lifts schema and classification metadata from summary when metadata lacks it', () => {
    const flat = flattenWorkspacePayload({ metadata: { documentId: 'D1' }, summary: { schemaName: 'Passport', schemaVersion: '1.0', classificationConfidence: 0.98 } });
    expect(flat).toMatchObject({ schemaName: 'Passport', schemaVersion: '1.0', classificationConfidence: 0.98 });
  });

  it('keeps a flat (legacy/mock) payload unchanged', () => {
    const flat = flattenWorkspacePayload({ documentId: 'D1', documentStatus: 'Processing', currentStage: 'OCR', progress: 40, displayFileName: 'x.pdf', uploadedAt: '2026-10-11T09:30:00.000Z' });
    expect(flat).toMatchObject({ documentId: 'D1', documentStatus: 'Processing', currentStage: 'OCR', progress: 40, displayFileName: 'x.pdf', uploadedAt: '2026-10-11T09:30:00.000Z' });
  });

  it('does not throw on empty or non-object payloads', () => {
    expect(flattenWorkspacePayload(null)).toBeTypeOf('object');
    expect(flattenWorkspacePayload([])).toBeTypeOf('object');
  });

  it('produces a timeline with Review Required as the current step for the real payload', () => {
    const flat = flattenWorkspacePayload(real);
    const steps = buildLifecycleSteps(toLifecycleState(flat.documentStatus, flat.currentStage));
    expect(steps.map((s) => `${s.label}:${s.done}`)).toEqual(['Upload:true', 'Queued:true', 'Extracted:true', 'Review Required:false', 'Completed:false']);
  });
});
