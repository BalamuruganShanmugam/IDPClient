import { describe, expect, it } from 'vitest';
import { isActiveLifecycleState, resolveProgress, toLifecycleState } from './LifecycleState';

describe('LifecycleState', () => {
  it('maps backend values', () => {
    expect(toLifecycleState('Queued')).toBe('Queued');
    expect(toLifecycleState('Review Required')).toBe('ReviewRequired');
    expect(toLifecycleState('Processing', 'ExtractionCompleted')).toBe('ReviewRequired');
    expect(toLifecycleState('Failed')).toBe('Failed');
    expect(toLifecycleState('Ready')).toBe('ReviewRequired');
  });
  it('maps In Review and Rejected instead of treating them as Processing', () => {
    expect(toLifecycleState('Rejected')).toBe('Rejected');
    expect(toLifecycleState('In Review')).toBe('InReview');
    expect(toLifecycleState('InReview')).toBe('InReview');
  });
  it('does not keep polling a rejected or in-review document', () => {
    expect(isActiveLifecycleState(toLifecycleState('Rejected'))).toBe(false);
    expect(isActiveLifecycleState(toLifecycleState('InReview'))).toBe(false);
  });
  it('polls only while active', () => {
    expect(isActiveLifecycleState('Queued')).toBe(true);
    expect(isActiveLifecycleState('Processing')).toBe(true);
    expect(isActiveLifecycleState('ReviewRequired')).toBe(false);
  });
  it('prefers backend progress, falls back to stage mapping', () => {
    expect(resolveProgress(60, 'ClassificationProcessing')).toBe(60);
    expect(resolveProgress(undefined, 'ClassificationProcessing')).toBe(50);
    expect(resolveProgress(undefined, 'ExtractionProcessing')).toBe(75);
    expect(resolveProgress(undefined, 'ExtractionCompleted')).toBe(100);
  });
});
