export const LIFECYCLE_STATES = ['Queued', 'Processing', 'ReviewRequired', 'InReview', 'Approved', 'Completed', 'Rejected', 'Failed'] as const;

export type LifecycleState = (typeof LIFECYCLE_STATES)[number];

export const PROCESSING_STAGES = ['Queued', 'ClassificationProcessing', 'ExtractionProcessing', 'ExtractionCompleted'] as const;

export type ProcessingStage = (typeof PROCESSING_STAGES)[number];

/** Lifecycle states in which the server is still working and the client keeps polling. */
export const ACTIVE_LIFECYCLE_STATES: readonly LifecycleState[] = ['Queued', 'Processing'];

export function isActiveLifecycleState(state: LifecycleState) {
  return ACTIVE_LIFECYCLE_STATES.includes(state);
}

export const compactKey = (value: unknown) => (typeof value === 'string' ? value.replace(/[^a-z]/gi, '').toLowerCase() : '');
const compact = (value: unknown) => (typeof value === 'string' ? value.replace(/[^a-z]/gi, '').toLowerCase() : '');

/**
 * Maps backend status / stage strings (e.g. "ReviewRequired", "Review Required",
 * "ExtractionCompleted") onto the shared LifecycleState model.
 */
export function toLifecycleState(status: unknown, currentStage?: unknown): LifecycleState {
  const normalizedStatus = compact(status);
  const normalizedStage = compact(currentStage);

  switch (normalizedStatus) {
    case 'queued':
    case 'uploaded':
      return 'Queued';
    case 'reviewrequired':
    case 'needsreview':
    case 'ready':
    case 'extractioncompleted':
      return 'ReviewRequired';
    case 'inreview':
      return 'InReview';
    case 'rejected':
      return 'Rejected';
    case 'approved':
      return 'Approved';
    case 'completed':
      return 'Completed';
    case 'failed':
      return 'Failed';
    case 'processing':
      return normalizedStage === 'extractioncompleted' ? 'ReviewRequired' : 'Processing';
    default:
      return 'Processing';
  }
}

const DEFAULT_PROGRESS_BY_STAGE: Record<string, number> = {
  queued: 0,
  classificationprocessing: 50,
  extractionprocessing: 75,
  extractioncompleted: 100,
};

/** Backend progress wins; the default stage mapping is only a fallback. */
export function resolveProgress(progress: unknown, currentStage?: unknown, state?: LifecycleState) {
  if (typeof progress === 'number' && Number.isFinite(progress)) {
    return Math.max(0, Math.min(100, progress));
  }

  const byStage = DEFAULT_PROGRESS_BY_STAGE[compact(currentStage)];
  if (byStage !== undefined) {
    return byStage;
  }

  return state === 'ReviewRequired' || state === 'Approved' || state === 'Completed' ? 100 : 0;
}

const STAGE_STEP_INDEX: Record<string, number> = {
  classificationprocessing: 0,
  extractionprocessing: 1,
  extractioncompleted: 2,
};

/** Index of the active visualization step (0 Classification, 1 Extraction, 2 Review Preparation); -1 when none. */
export function stageStepIndex(currentStage?: unknown) {
  return STAGE_STEP_INDEX[compact(currentStage)] ?? -1;
}

/** Renders a backend-provided stage name for display without hardcoding stage names. */
export function formatStageLabel(stage: string | undefined) {
  if (!stage) {
    return '';
  }

  return stage.replace(/([a-z])([A-Z])/g, '$1 $2').trim();
}
