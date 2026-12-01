import type { RootState } from '@/store';
import { AppRoutes } from '@/app/routing/RouteConstants';
import type { ProcessingStatusPageModel, ProcessingStatusTone } from './types';

const formatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatDateLabel(value?: string) {
  if (!value) {
    return 'Unavailable';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return 'Unavailable';
  }

  return formatter.format(parsed);
}

function toneForStatus(status: ProcessingStatusPageModel['status']): ProcessingStatusTone {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Failed':
      return 'danger';
    case 'Review Required':
      return 'warning';
    case 'Queued':
      return 'neutral';
    case 'Processing':
    default:
      return 'brand';
  }
}

function toneForMetricLabel(label: string): ProcessingStatusTone {
  if (label === 'Validation') {
    return 'warning';
  }
  return 'neutral';
}

function buildStageRoute(stageLabel: string, documentId: string) {
  switch (stageLabel) {
    case 'OCR':
      return AppRoutes.processingOcr;
    case 'Extraction Result':
      return AppRoutes.documentExtraction.replace(':documentId', documentId);
    case 'Classification Result':
    case 'ClassificationProcessing':
    case 'ClassificationCompleted':
      return AppRoutes.documentClassification.replace(':documentId', documentId);
    case 'Validation Result':
      return AppRoutes.processingValidation;
    case 'Review Workbench':
      return AppRoutes.documentReview.replace(':documentId', documentId);
    case 'Workflow / Approval':
      return AppRoutes.reviewApprovals;
    default:
      return undefined;
  }
}

export const selectProcessingStatusState = (state: RootState) => state.processingStatus;
export const selectProcessingStatusRecord = (state: RootState) => state.processingStatus.record;
export const selectProcessingStatusLoading = (state: RootState) => state.processingStatus.loading;
export const selectProcessingStatusRefreshing = (state: RootState) => state.processingStatus.refreshing;
export const selectProcessingStatusError = (state: RootState) => state.processingStatus.error;
export const selectSelectedProcessingDocumentId = (state: RootState) => state.processingStatus.selectedDocumentId;

export function selectProcessingStatusPageModel(state: RootState): ProcessingStatusPageModel | null {
  const record = selectProcessingStatusRecord(state);
  if (!record) {
    return null;
  }

  const navigationBase = record.documentId;
  const actions = [
    { label: 'Open classification', to: AppRoutes.documentClassification.replace(':documentId', navigationBase), disabled: record.progress < 40 },
    { label: 'Open extraction', to: AppRoutes.documentExtraction.replace(':documentId', navigationBase), disabled: record.progress < 30 },
    { label: 'Open validation', to: AppRoutes.processingValidation, disabled: record.progress < 70 },
    { label: 'Open review', to: AppRoutes.documentReview.replace(':documentId', navigationBase), disabled: record.progress < 80 },
  ];

  const metrics = [
    { key: 'ocrConfidence', label: 'OCR confidence', value: `${record.metrics.ocrConfidence}%`, tone: toneForMetricLabel('OCR') },
    { key: 'classificationConfidence', label: 'Classification confidence', value: `${record.metrics.classificationConfidence}%`, tone: toneForMetricLabel('Classification') },
    { key: 'extractionConfidence', label: 'Extraction confidence', value: `${record.metrics.extractionConfidence}%`, tone: toneForMetricLabel('Extraction') },
    { key: 'validationStatus', label: 'Validation', value: record.metrics.validationStatus, tone: record.metrics.validationStatus === 'Failed' ? 'danger' : record.metrics.validationStatus === 'Warning' ? 'warning' : 'success' },
  ] as ProcessingStatusPageModel['metrics'];

  const stages = record.stages.map((stage) => ({
    ...stage,
    route: stage.route ?? buildStageRoute(stage.label, record.documentId),
  }));

  return {
    documentId: record.documentId,
    documentName: record.documentName,
    currentStage: record.currentStage,
    documentStatus: record.documentStatus,
    status: record.status,
    statusTone: toneForStatus(record.status),
    progress: record.progress,
    confidence: record.confidence,
    durationLabel: record.durationLabel,
    startedAtLabel: formatDateLabel(record.startedAt ?? record.startTime),
    lastUpdatedLabel: formatDateLabel(record.lastUpdated),
    startTimeLabel: formatDateLabel(record.startTime ?? record.startedAt),
    messages: record.messages,
    stages,
    metrics,
    actions,
  };
}
