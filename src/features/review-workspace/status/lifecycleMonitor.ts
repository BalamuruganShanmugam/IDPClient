// S-004R Phase 3+4: Enterprise Document Lifecycle Monitor (replaces the internal-jargon
// lifecycle page). Statuses normalized via the canonical vocabulary (Phase 1); labels are
// UI mappings only. Actions use business-friendly labels; Review Document is disabled while
// processing with an explanatory notice, enabled at ReviewRequired -> review workspace route.

import type { DocumentStatus } from '../status/documentStatus';
import { documentStatusLabel } from '../status/documentStatus';

export type LifecycleStageState = 'completed' | 'current' | 'pending' | 'failed';

export type LifecycleStage = {
  key: string;
  label: string;
  state: LifecycleStageState;
};

export const LIFECYCLE_STAGE_KEYS = [
  'Uploaded', 'Registered', 'Queued', 'OcrComplete', 'ExtractionProcessing',
  'ValidationPending', 'ReadyForReview', 'InReview', 'Approved',
] as const;

export type LifecycleStageKey = (typeof LIFECYCLE_STAGE_KEYS)[number];

const STAGE_LABELS: Record<LifecycleStageKey, string> = {
  Uploaded: 'Uploaded',
  Registered: 'Registered',
  Queued: 'Queued',
  OcrComplete: 'OCR Complete',
  ExtractionProcessing: 'Extraction Processing',
  ValidationPending: 'Validation Pending',
  ReadyForReview: 'Ready For Review',
  InReview: 'In Review',
  Approved: 'Approved',
};

/** Pipeline stage progression derived from progress %, status, and review state (no extra API calls). */
export function deriveLifecycleStages(
  progress: number,
  status: DocumentStatus,
  reviewStatus?: 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected',
): LifecycleStage[] {
  const idx = (key: LifecycleStageKey) => LIFECYCLE_STAGE_KEYS.indexOf(key);
  const state = (key: LifecycleStageKey): LifecycleStageState => {
    if (status === 'Failed') return idx(key) <= idx('Queued') ? 'completed' : 'failed';
    const current =
      reviewStatus === 'Approved' ? idx('Approved')
      : reviewStatus === 'InReview' ? idx('InReview')
      : reviewStatus === 'NeedsReview' ? idx('ReadyForReview')
      : progress >= 90 ? idx('ValidationPending')
      : progress >= 50 ? idx('ExtractionProcessing')
      : progress >= 10 ? idx('OcrComplete')
      : progress > 0 ? idx('Queued')
      : idx('Uploaded');
    return idx(key) < current ? 'completed' : idx(key) === current ? 'current' : 'pending';
  };
  return LIFECYCLE_STAGE_KEYS.map((key) => ({ key, label: STAGE_LABELS[key], state: state(key) }));
}

export type LifecycleActions = {
  label: string;
  enabled: boolean;
  disabledReason?: string;
};

/** Phase 3 actions: business-friendly labels; Review gated on processing state. */
export function deriveLifecycleActions(status: DocumentStatus): Record<string, LifecycleActions> {
  const processing = status === 'Queued' || status === 'Processing';
  return {
    classification: { label: 'View Classification', enabled: !processing },
    extraction: { label: 'View Extracted Data', enabled: !processing },
    validation: { label: 'View Validation Results', enabled: !processing },
    review: processing
      ? { label: 'Review Document', enabled: false, disabledReason: 'Review available after processing completes.' }
      : { label: 'Review Document', enabled: true },
  };
}

export function stageSummary(status: DocumentStatus, progress: number, lastUpdated: string, durationSeconds: number) {
  return {
    currentStage: documentStatusLabel(status),
    status,
    progress,
    lastUpdated,
    durationSeconds,
  };
}