import { compactKey } from './LifecycleState';

export type FailureState =
  | 'ClassificationFailure'
  | 'ExtractionFailure'
  | 'DocumentLoadingFailure'
  | 'BackgroundProcessingFailure'
  | 'ProcessingTimeout';

export const FAILURE_TITLES: Record<FailureState, string> = {
  ClassificationFailure: 'Classification failed',
  ExtractionFailure: 'Extraction failed',
  DocumentLoadingFailure: 'Document could not be loaded',
  BackgroundProcessingFailure: 'Background processing failed',
  ProcessingTimeout: 'Processing timed out',
};

export const DEFAULT_FAILURE_REASON = 'Document processing failed. Please contact administrator.';

const CODE_MAP: Record<string, FailureState> = {
  classificationfailed: 'ClassificationFailure',
  extractionfailed: 'ExtractionFailure',
  documentloadfailed: 'DocumentLoadingFailure',
  processingtimeout: 'ProcessingTimeout',
};

const STAGE_MAP: Record<string, FailureState> = {
  classificationprocessing: 'ClassificationFailure',
  extractionprocessing: 'ExtractionFailure',
};

/** failureCode (case-insensitive) first, then currentStage, then Background Processing Failure. */
export function mapFailureState(failureCode?: string, currentStage?: string): FailureState {
  return CODE_MAP[compactKey(failureCode)] ?? STAGE_MAP[compactKey(currentStage)] ?? 'BackgroundProcessingFailure';
}
