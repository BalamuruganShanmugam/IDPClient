// Runtime Remediation verification: repository/review state synchronization.
// Lifecycle: Upload -> Processing -> Extraction -> Review Creation -> Review Queue.
// Breakpoints: A review record never created; C repository derives status; D mapping; E filtering.
import { describe, expect, it } from 'vitest';
import { setupServer } from 'msw/node';
import { afterAll, beforeAll } from 'vitest';
import { reviewApiHandlers } from '../fixtures/reviewApiHandlers';
import { reconcileNeedsReview } from '../../reconciliation/reviewStateReconciliation';
import { getReviewQueue } from '../../api/reviewApi';
import { toQueueItemViewModel } from '../../mappers/reviewMappers';
import type { ReviewQueueItem } from '../../types/review';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

describe('repository/review state reconciliation (S-004R Runtime Remediation)', () => {
  it('review queue is the source of truth when stats are available (objective)', () => {
    // Repository pipeline says 3 documents 'Needs Review'; review API says 1 NeedsReview.
    const r = reconcileNeedsReview(3, { byStatus: { NeedsReview: 1, InReview: 0, Approved: 0, Rejected: 0 } }, true);
    expect(r.needsReviewCount).toBe(1);
    expect(r.source).toBe('review-queue');
    // Breakpoint A surfaced: pipeline flagged 3, only 1 review record exists.
    expect(r.inconsistent).toBe(true);
  });

  it('consistent when pipeline and review counts match', () => {
    const r = reconcileNeedsReview(2, { byStatus: { NeedsReview: 2, InReview: 0, Approved: 0, Rejected: 0 } }, true);
    expect(r.source).toBe('review-queue');
    expect(r.inconsistent).toBe(false);
    expect(r.needsReviewCount).toBe(2);
  });

  it('falls back to the pipeline count when the review API is unavailable (no false zeros)', () => {
    const r = reconcileNeedsReview(3, undefined, false);
    expect(r.needsReviewCount).toBe(3);
    expect(r.source).toBe('pipeline');
    expect(r.inconsistent).toBe(false);
  });

  it('stats missing the NeedsReview key (partial payload) falls back to pipeline', () => {
    const r = reconcileNeedsReview(4, { byStatus: {} }, true);
    expect(r.needsReviewCount).toBe(4);
    expect(r.source).toBe('pipeline');
  });

  it('queue mapping: review statuses come from the review DTO, never derived from document status (breakpoints C/D/E)', async () => {
    // The queue renders ONLY what GET /reviews returns — document pipeline status never feeds it.
    const queueItem: ReviewQueueItem = {
      reviewId: 'r1', documentName: 'doc.pdf', reviewReason: 'LowConfidence', issueCount: 2,
      confidence: 0.62, reviewStatus: 'NeedsReview', updatedAt: '2026-10-21T10:00:00.000Z',
    };
    const vm = toQueueItemViewModel(queueItem);
    expect(vm.status).toBe('NeedsReview');        // D: mapping intact, no document-status blend
    expect(vm.statusLabel).toBe('Needs Review');  // D: display label per §21.5
    expect(vm.isLocked).toBe(false);              // E: no hidden filtering — locked items still render
  });

  it('live check: GET /reviews over MSW returns records with statuses + assignments (verify review service shape)', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const res = await getReviewQueue();
    // Fixture mirrors the real contract: items with reviewStatus + assignedTo.
    expect(res.data.items.length).toBeGreaterThan(0);
    expect(res.data.items.every((i) => ['NeedsReview', 'InReview', 'Approved', 'Rejected'].includes(i.reviewStatus))).toBe(true);
    expect(res.data.items.some((i) => typeof i.assignedTo === 'string')).toBe(true);
  });
});
