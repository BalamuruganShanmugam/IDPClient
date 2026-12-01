import type { LifecycleState } from '@/models/LifecycleState';

export type LifecycleStep = { label: string; done: boolean; failed?: boolean };

/** The real persisted document lifecycle: Upload, Queued, Extracted, Review Required, Completed. */
export function buildLifecycleSteps(state: LifecycleState): LifecycleStep[] {
  const upload = { label: 'Upload', done: true };
  const queued = { label: 'Queued', done: true };
  switch (state) {
    case 'Failed':
      return [upload, queued, { label: 'Failed', done: false, failed: true }];
    case 'Queued':
    case 'Processing':
      return [upload, queued, { label: 'Extracted', done: false }];
    case 'ReviewRequired':
      return [upload, queued, { label: 'Extracted', done: true }, { label: 'Review Required', done: false }, { label: 'Completed', done: false }];
    default:
      return [upload, queued, { label: 'Extracted', done: true }, { label: 'Review Completed', done: true }, { label: 'Completed', done: true }];
  }
}

export function currentLifecycleStep(steps: LifecycleStep[]) {
  return steps.find((step) => !step.done && !step.failed)?.label;
}
