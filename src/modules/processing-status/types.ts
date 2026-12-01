import type { DocumentLifecycleStage, DocumentLifecycleMetrics, DocumentLifecycleStatus, DocumentStatusDto } from '@/features/documents/models';
import type { WorkflowStage } from '@/services/mockData';

export type ProcessingStatusTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

export type ProcessingStatusStageState = DocumentLifecycleStage['state'];

export type ProcessingStatusMetrics = DocumentLifecycleMetrics;

export type ProcessingStatusStage = DocumentLifecycleStage;

export type ProcessingStatusRecord = DocumentStatusDto;

export type ProcessingStatusPageModel = {
  documentId: string;
  documentName: string;
  currentStage: WorkflowStage;
  documentStatus: DocumentLifecycleStatus;
  status: DocumentLifecycleStatus;
  statusTone: ProcessingStatusTone;
  progress: number;
  confidence: number;
  durationLabel: string;
  startedAtLabel: string;
  lastUpdatedLabel: string;
  startTimeLabel: string;
  messages: string[];
  stages: ProcessingStatusStage[];
  metrics: Array<{ key: string; label: string; value: string; tone: ProcessingStatusTone }>;
  actions: Array<{ label: string; to: string; tone?: ProcessingStatusTone; disabled?: boolean }>;
};
