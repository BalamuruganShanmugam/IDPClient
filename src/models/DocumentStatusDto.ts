import type { LifecycleState } from './LifecycleState';

export type DocumentStatusDto = {
  documentId: string;
  status: LifecycleState;
  currentStage: string;
  progress: number;
  lastUpdatedUtc?: string;
  failureReason?: string;
  failureCode?: string;
};
