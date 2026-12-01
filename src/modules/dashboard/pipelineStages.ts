import { toLifecycleState } from '@/models/LifecycleState';

export type PipelineStageKey = 'Queued' | 'Classification' | 'Extraction' | 'ReviewRequired' | 'InReview' | 'Completed' | 'Rejected' | 'Failed';

/** `filter` is the Document Repository status filter that lists the same documents. */
export const PIPELINE_STAGES: Array<{ key: PipelineStageKey; label: string; filter: string; tone?: 'danger' }> = [
  { key: 'Queued', label: 'Queued', filter: 'Processing' },
  { key: 'Classification', label: 'Classification', filter: 'Processing' },
  { key: 'Extraction', label: 'Extraction', filter: 'Processing' },
  { key: 'ReviewRequired', label: 'Review Required', filter: 'ReviewRequired' },
  { key: 'InReview', label: 'In Review', filter: 'InReview' },
  { key: 'Completed', label: 'Completed', filter: 'Completed' },
  { key: 'Rejected', label: 'Rejected', filter: 'Rejected' },
  { key: 'Failed', label: 'Failed', filter: 'Failed', tone: 'danger' },
];

type PipelineDocument = { status?: string; documentStatus?: string; currentStage?: string; workflowStage?: string; exportStatus?: unknown };

const compact = (value: unknown) => (typeof value === 'string' ? value.replace(/[^a-z]/gi, '').toLowerCase() : '');

export function getPipelineStage(document: PipelineDocument): PipelineStageKey {
  const raw = compact(document.documentStatus ?? document.status);
  // V1 statuses the shared lifecycle model does not carry; legacy Approved counts as Completed.
  if (raw === 'inreview') return 'InReview';
  if (raw === 'rejected') return 'Rejected';
  if (raw === 'approved') return 'Completed';
  const state = toLifecycleState(document.documentStatus ?? document.status, document.currentStage ?? document.workflowStage);
  if (state === 'Processing') {
    return compact(document.currentStage ?? document.workflowStage).includes('classification') ? 'Classification' : 'Extraction';
  }
  if (state === 'ReviewRequired') return 'ReviewRequired';
  return state === 'Approved' ? 'Completed' : state;
}

export function countPipelineStages(documents: PipelineDocument[]) {
  const counts = Object.fromEntries(PIPELINE_STAGES.map((stage) => [stage.key, 0])) as Record<PipelineStageKey, number>;
  documents.forEach((document) => { counts[getPipelineStage(document)] += 1; });
  return PIPELINE_STAGES.map((stage) => ({ ...stage, count: counts[stage.key] }));
}
