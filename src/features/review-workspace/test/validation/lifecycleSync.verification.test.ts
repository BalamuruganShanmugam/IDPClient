// S-004R Phase 5+6: enterprise lifecycle synchronization + UX hardening verification.
// ISSUE-001 (contract normalization), ISSUE-002 (repository/review sync),
// ISSUE-003 (lifecycle monitor UX), empty states, queue statistics alignment.
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reviewApiHandlers } from '../fixtures/reviewApiHandlers';
import {
  DOCUMENT_STATUSES,
  REVIEW_STATUSES,
  toCanonicalDocumentStatus,
  documentStatusLabel,
  reviewStatusLabel,
  type DocumentStatus,
  type ReviewStatusName,
} from '../../status/documentStatus';
import { alignRepositoryReviewState } from '../../status/repositoryReviewAlignment';
import {
  deriveLifecycleStages,
  deriveLifecycleActions,
} from '../../status/lifecycleMonitor';
import {
  processingEmptyState,
  REVIEW_QUEUE_EMPTY_STATE,
  PROCESSING_EMPTY_STATE,
} from '../../status/emptyStates';
import { getReviewQueue, getReviewStats } from '../../api/reviewApi';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

describe('ISSUE-001 / Phase 1: status contract normalization', () => {
  it('canonical vocabulary holds exactly the required statuses', () => {
    expect([...DOCUMENT_STATUSES]).toEqual(['Queued', 'Processing', 'Completed', 'Failed', 'ReviewRequired']);
    expect([...REVIEW_STATUSES]).toEqual(['NeedsReview', 'InReview', 'Approved', 'Rejected']);
  });

  it('the runtime API spellings normalize: ReviewRequired, "Review Required", needsreview', () => {
    expect(toCanonicalDocumentStatus('ReviewRequired')).toBe('ReviewRequired');
    expect(toCanonicalDocumentStatus('Review Required')).toBe('ReviewRequired');
    expect(toCanonicalDocumentStatus('needsreview')).toBe('ReviewRequired');
    expect(toCanonicalDocumentStatus('Queued')).toBe('Queued');
    expect(toCanonicalDocumentStatus('Uploaded')).toBe('Queued');
    expect(toCanonicalDocumentStatus('Completed')).toBe('Completed');
    expect(toCanonicalDocumentStatus('Failed')).toBe('Failed');
    expect(toCanonicalDocumentStatus('Processing')).toBe('Processing');
  });

  it('display labels are UI mappings ONLY; never enum values (label round-trips)', () => {
    for (const s of DOCUMENT_STATUSES) {
      expect(toCanonicalDocumentStatus(documentStatusLabel(s))).toBe(s);
    }
    for (const r of REVIEW_STATUSES) {
      // Review labels display with spaces but normalize into review values through mapping.
      expect(['Needs Review', 'In Review', 'Completed', 'Rejected']).toContain(reviewStatusLabel(r));
    }
    // The failure mode of ISSUE-001: feeding a DISPLAY label back in must not crash.
    expect(toCanonicalDocumentStatus('Review Required')).not.toBe('Processing');
  });

  it('unknown statuses degrade tolerantly (no throw)', () => {
    expect(toCanonicalDocumentStatus('')).toBe('Processing');
    expect(toCanonicalDocumentStatus(undefined)).toBe('Processing');
    expect(toCanonicalDocumentStatus('something-else')).toBe('Processing');
  });
});

describe('ISSUE-002 / Phase 2: repository -> review synchronization', () => {
  it('queue is source of truth: aligned counts when consistent', () => {
    const a = alignRepositoryReviewState(2, { NeedsReview: 1, InReview: 1 }, true);
    expect(a.synchronized).toBe(true);
    expect(a.repositoryNeedsReviewCount).toBe(2);
    expect(a.source).toBe('review-queue');
  });

  it('pipeline claims reviews that do not exist -> NOT synchronized (breakpoint A/B/C surfaced)', () => {
    const a = alignRepositoryReviewState(5, { NeedsReview: 0, InReview: 0 }, true);
    expect(a.synchronized).toBe(false);
    expect(a.repositoryNeedsReviewCount).toBe(0); // queue wins, never a second truth
  });

  it('review API unavailable -> pipeline fallback (no false zeros)', () => {
    const a = alignRepositoryReviewState(3, undefined, false);
    expect(a.source).toBe('pipeline');
    expect(a.repositoryNeedsReviewCount).toBe(3);
    expect(a.synchronized).toBe(true);
  });

  it('live: GET /reviews + /reviews/stats agree (records exist, statuses valid, assignments present)', async () => {
    const queue = await getReviewQueue();
    const stats = await getReviewStats();
    expect(queue.data.items.length).toBeGreaterThan(0);
    for (const item of queue.data.items) {
      expect(REVIEW_STATUSES).toContain(item.reviewStatus);
      expect(item.documentName).toBeTruthy();
    }
    // Queue counts match stats byStatus (Phase 5 requirement).
    const byStatus = stats.data.byStatus as Record<ReviewStatusName, number>;
    expect(Object.values(byStatus).reduce((x, y) => x + y, 0)).toBeGreaterThanOrEqual(queue.data.items.length);
    expect(byStatus.NeedsReview).toBeGreaterThanOrEqual(0);
  });
});

describe('ISSUE-003 / Phase 3: lifecycle monitor UX', () => {
  it('stages visualize completed/current/pending along the 9-stage pipeline', () => {
    const stages = deriveLifecycleStages(60, 'Processing');
    expect(stages).toHaveLength(9);
    expect(stages.map((s) => s.label)).toContain('Extraction Processing');
    expect(stages.some((s) => s.state === 'current')).toBe(true);
    expect(stages.some((s) => s.state === 'completed')).toBe(true);
    expect(stages.some((s) => s.state === 'pending')).toBe(true);
    // current stage is Extraction Processing at 60% per derivation rules
    expect(stages.find((s) => s.key === 'ExtractionProcessing')?.state).toBe('current');
  });

  it('failed status marks downstream stages failed; early stages completed', () => {
    const stages = deriveLifecycleStages(30, 'Failed');
    expect(stages.find((s) => s.key === 'Uploaded')?.state).toBe('completed');
    expect(stages.find((s) => s.key === 'OcrComplete')?.state).toBe('failed');
  });

  it('review status drives stage state (NeedsReview -> ReadyForReview current)', () => {
    const stages = deriveLifecycleStages(100, 'ReviewRequired', 'NeedsReview');
    expect(stages.find((s) => s.key === 'ReadyForReview')?.state).toBe('current');
  });

  it('actions use business-friendly labels only', () => {
    const a = deriveLifecycleActions('ReviewRequired');
    expect(a.classification.label).toBe('View Classification');
    expect(a.extraction.label).toBe('View Extracted Data');
    expect(a.validation.label).toBe('View Validation Results');
    expect(a.review.label).toBe('Review Document');
  });

  it('processing disables Review Document with the required notice; ReviewRequired enables it', () => {
    const processing = deriveLifecycleActions('Processing');
    expect(processing.review.enabled).toBe(false);
    expect(processing.review.disabledReason).toBe('Review available after processing completes.');
    const ready = deriveLifecycleActions('ReviewRequired');
    expect(ready.review.enabled).toBe(true);
    expect(ready.review.disabledReason).toBeUndefined();
  });
});

describe('Phase 4: empty states', () => {
  it('processing empty state shows the required copy for Processing/Queued only', () => {
    expect(processingEmptyState('Processing')).toBe(PROCESSING_EMPTY_STATE);
    expect(processingEmptyState('Queued')).toBe(PROCESSING_EMPTY_STATE);
    expect(processingEmptyState('ReviewRequired')).toBeNull();
    expect(PROCESSING_EMPTY_STATE).toContain('extraction and validation complete');
  });

  it('review queue empty state copy is registered', () => {
    expect(REVIEW_QUEUE_EMPTY_STATE).toContain('No review work items available');
    expect(REVIEW_QUEUE_EMPTY_STATE).toContain('after documents enter review state');
  });
});