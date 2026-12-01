// S-004R-HARDENING-02: synchronization validation.
// Repository Needs Review count = Queue Needs Review count = Stats count; workspace items = queue items.
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import {
  reviewQueueResponseFixture,
  reviewStatsResponseFixture,
} from '../fixtures/reviewApiFixtures';
import { getReviewQueue, getReviewStats, getReviewWorkspace } from '../../api/reviewApi';
import { alignRepositoryReviewState } from '../../status/repositoryReviewAlignment';
import { reconcileNeedsReview } from '../../reconciliation/reviewStateReconciliation';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

describe('HARDENING-02 synchronization: repository = queue = stats = workspace', () => {
  it('queue items, stats counts, and workspace records agree on review state', async () => {
    const queue = await getReviewQueue();
    const stats = await getReviewStats();

    // Stats byStatus counts cover the queue items' statuses (needs review family).
    const queueNeeds = queue.data.items.filter(
      (i) => i.reviewStatus === 'NeedsReview' || i.reviewStatus === 'InReview',
    ).length;
    const statsNeeds = (stats.data.byStatus.NeedsReview ?? 0) + (stats.data.byStatus.InReview ?? 0);
    expect(statsNeeds).toBeGreaterThan(0);
    expect(queueNeeds).toBe(statsNeeds); // queue = stats

    // Every queue item resolves to a loadable workspace record (queue = workspace).
    for (const item of queue.data.items) {
      const ws = await getReviewWorkspace(item.reviewId);
      expect(ws.data.review.reviewStatus).toBe(item.reviewStatus);
      expect(ws.data.review.documentName).toBe(item.documentName);
    }

    // Repository alignment: pipeline count matches queue source of truth -> synchronized.
    const alignment = alignRepositoryReviewState(statsNeeds, stats.data.byStatus, true);
    expect(alignment.synchronized).toBe(true);
    expect(alignment.repositoryNeedsReviewCount).toBe(statsNeeds);
  });

  it('detects mismatch when the pipeline claims more Needs Review than the queue holds (breakpoint surfaced)', async () => {
    const queue = await getReviewQueue();
    const queueNeeds = queue.data.items.filter((i) => i.reviewStatus === 'NeedsReview').length;
    const alignment = alignRepositoryReviewState(queueNeeds + 2, reviewStatsResponseFixture.byStatus, true);
    expect(alignment.synchronized).toBe(false); // surfaced, never hidden
    expect(alignment.source).toBe('review-queue');
  });

  it('reconciliation keeps review stats as the single source of truth', async () => {
    const stats = await getReviewStats();
    const r = reconcileNeedsReview(99, { byStatus: stats.data.byStatus }, true);
    expect(r.needsReviewCount).toBe(stats.data.byStatus.NeedsReview);
    expect(r.inconsistent).toBe(true); // 99 != actual — breakpoint A/B surfaced
  });

  it('empty queue is consistent with empty stats (no phantom repository claims)', async () => {
    server.use(
      http.get(reviewApiUrl.queue, () =>
        HttpResponse.json({ items: [], totalCount: 0, page: 1, pageSize: 10, hasMore: false })),
      http.get(reviewApiUrl.stats, () =>
        HttpResponse.json({
          byStatus: { NeedsReview: 0, InReview: 0, Approved: 0, Rejected: 0 },
          byReason: {},
          averageReviewDurationSeconds: null,
          oldestNeedsReviewAt: null,
        })),
    );
    const queue = await getReviewQueue();
    const stats = await getReviewStats();
    expect(queue.data.items).toHaveLength(0);
    expect(stats.data.byStatus.NeedsReview).toBe(0);
    const alignment = alignRepositoryReviewState(0, stats.data.byStatus, true);
    expect(alignment.synchronized).toBe(true);
    expect(alignment.repositoryNeedsReviewCount).toBe(0);
  });
});