import { describe, expect, it } from 'vitest';
import { countPipelineStages, getPipelineStage } from './pipelineStages';

describe('pipeline stages', () => {
  it('maps lifecycle status and stage onto real pipeline stages', () => {
    expect(getPipelineStage({ status: 'Uploaded' })).toBe('Queued');
    expect(getPipelineStage({ status: 'Queued', currentStage: 'Queued' })).toBe('Queued');
    expect(getPipelineStage({ status: 'Processing', currentStage: 'ClassificationProcessing' })).toBe('Classification');
    expect(getPipelineStage({ status: 'Processing', currentStage: 'ExtractionProcessing' })).toBe('Extraction');
    expect(getPipelineStage({ status: 'ReviewRequired' })).toBe('ReviewRequired');
    expect(getPipelineStage({ documentStatus: 'Needs Review' })).toBe('ReviewRequired');
    expect(getPipelineStage({ status: 'Approved' })).toBe('Completed'); // legacy Approved is Completed in V1
    expect(getPipelineStage({ status: 'Ready' })).toBe('ReviewRequired'); // historical Ready
    expect(getPipelineStage({ status: 'InReview' })).toBe('InReview');
    expect(getPipelineStage({ status: 'Rejected' })).toBe('Rejected');
    expect(getPipelineStage({ status: 'Completed' })).toBe('Completed');
    expect(getPipelineStage({ status: 'Failed' })).toBe('Failed');
  });

  it('counts every document exactly once', () => {
    const counts = countPipelineStages([{ status: 'ReviewRequired' }, { status: 'ReviewRequired' }, { status: 'Failed' }, { status: 'Completed' }]);
    expect(counts.find((c) => c.key === 'ReviewRequired')?.count).toBe(2);
    expect(counts.reduce((sum, c) => sum + c.count, 0)).toBe(4);
  });
});

describe('export summary on the dashboard', () => {
  it('counts export statuses separately from document stages', async () => {
    const { summarizeExports } = await import('@/features/review-workspace/fieldReview/exportStatus');
    const docs = [{ status: 'Completed', exportStatus: 'Exported' }, { status: 'Completed', exportStatus: 'ExportFailed' }, { status: 'Completed' }];
    expect(summarizeExports(docs)).toEqual({ Queued: 0, Exporting: 0, Exported: 1, ExportFailed: 1 });
    expect(countPipelineStages(docs).find((c) => c.key === 'Completed')?.count).toBe(3);
  });
});
