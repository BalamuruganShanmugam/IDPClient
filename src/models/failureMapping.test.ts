import { describe, expect, it } from 'vitest';
import { FAILURE_TITLES, mapFailureState } from './failureMapping';

describe('mapFailureState', () => {
  it.each([
    ['CLASSIFICATION_FAILED', undefined, 'Classification failed'],
    [undefined, 'ClassificationProcessing', 'Classification failed'],
    ['extraction_failed', undefined, 'Extraction failed'],
    [undefined, 'ExtractionProcessing', 'Extraction failed'],
    ['DOCUMENT_LOAD_FAILED', undefined, 'Document could not be loaded'],
    ['PROCESSING_TIMEOUT', 'ExtractionProcessing', 'Processing timed out'],
    ['WHATEVER', 'Queued', 'Background processing failed'],
  ])('%s / %s -> %s', (code, stage, title) => {
    expect(FAILURE_TITLES[mapFailureState(code, stage)]).toBe(title);
  });
});
