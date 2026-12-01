import { describe, expect, it } from 'vitest';
import { confidenceToPercent, documentConfidence, formatConfidence, resolveDocumentConfidence } from './metadataFormatter';
import { toQueueItemViewModel } from '@/features/review-workspace/mappers/reviewMappers';
import type { ReviewQueueItem } from '@/features/review-workspace/types/review';

describe('resolveDocumentConfidence (one rule for every screen)', () => {
  it('prefers classification confidence, then overall confidence', () => {
    expect(resolveDocumentConfidence(0.96, 0.5)).toBe(0.96);
    expect(resolveDocumentConfidence(undefined, 0.5)).toBe(0.5);
    expect(resolveDocumentConfidence(null, 82)).toBe(82);
  });
  it('keeps a real 0 and returns null (never 0) when the server sent nothing', () => {
    expect(resolveDocumentConfidence(0, 0.9)).toBe(0);
    expect(resolveDocumentConfidence(undefined, undefined)).toBeNull();
    expect(resolveDocumentConfidence(null, null)).toBeNull();
    expect(resolveDocumentConfidence('x', NaN)).toBeNull();
  });
});

describe('review queue vs repository for the same document', () => {
  const item = (o: Partial<ReviewQueueItem>): ReviewQueueItem => ({
    reviewId: 'R1', documentName: 'ID_Card.pdf', reviewReason: 'LowConfidence', issueCount: 0, confidence: 0,
    reviewStatus: 'NeedsReview', updatedAt: '2026-11-13T21:41:59Z', ...o,
  } as ReviewQueueItem);

  it('shows the same percent the repository shows (server classification confidence, not the queue 0)', () => {
    // Repository: classification 1.0 -> 100%. The queue row also carries a `confidence` of 0 (the screenshot bug).
    const repository = confidenceToPercent(resolveDocumentConfidence(1, 0.6));
    const queue = toQueueItemViewModel(item({ classificationConfidence: 1, confidence: 0 })).confidencePct;
    expect(repository).toBe(100);
    expect(queue).toBe(100);
  });
  it('accepts a value already in percent (98) the same way as 0.98', () => {
    expect(toQueueItemViewModel(item({ classificationConfidence: 98 })).confidencePct).toBe(98);
    expect(toQueueItemViewModel(item({ classificationConfidence: 0.98 })).confidencePct).toBe(98);
  });
  it('falls back to the overall confidence when no classification confidence was sent', () => {
    expect(toQueueItemViewModel(item({ confidence: 0.71 })).confidencePct).toBe(71);
  });
  it('is null (rendered Not Available) when the server reported no confidence at all', () => {
    const vm = toQueueItemViewModel(item({ confidence: undefined as never }));
    expect(vm.confidencePct).toBeNull();
    expect(formatConfidence(null)).toBe('Not Available');
  });
});


describe('documentConfidence (the one resolver over a document object)', () => {
  it('takes the server fields in one fixed order: classification, confidence, extraction, overall', () => {
    expect(documentConfidence({ classificationConfidence: 0.98, confidence: 0.6, extractionConfidence: 0.5, overallConfidence: 0.4 })).toBe(0.98);
    expect(documentConfidence({ confidence: 0.6, extractionConfidence: 0.5, overallConfidence: 0.4 })).toBe(0.6);
    expect(documentConfidence({ extractionConfidence: 0.5, overallConfidence: 0.4 })).toBe(0.5);
    expect(documentConfidence({ overallConfidence: 0.4 })).toBe(0.4);
  });
  it('never defaults: nothing sent is null, and a real 0 is kept', () => {
    expect(documentConfidence({})).toBeNull();
    expect(documentConfidence(null)).toBeNull();
    expect(documentConfidence(undefined)).toBeNull();
    expect(documentConfidence({ confidence: null, classificationConfidence: undefined })).toBeNull();
    expect(documentConfidence({ confidence: 0 })).toBe(0);
  });
  it('does not alter the value (no rounding, no averaging)', () => {
    expect(documentConfidence({ confidence: 0.876 })).toBe(0.876);
  });
  it('formats a 0-1 value and an already-percent value to the same text', () => {
    expect(formatConfidence(documentConfidence({ confidence: 0.98 }))).toBe('98%');
    expect(formatConfidence(documentConfidence({ confidence: 98 }))).toBe('98%');
    expect(formatConfidence(documentConfidence({}))).toBe('Not Available');
  });
});
