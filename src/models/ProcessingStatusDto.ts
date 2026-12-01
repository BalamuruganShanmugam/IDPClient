import type { LifecycleState } from './LifecycleState';

export type ProcessingStatusDto = {
  jobId: string;
  documentId: string;
  status: LifecycleState;
  currentStage: string;
  progress: number;
  createdAtUtc?: string;
  lastUpdatedUtc?: string;
};
