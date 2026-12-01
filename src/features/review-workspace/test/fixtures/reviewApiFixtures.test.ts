// WP-CS004R-01: fixtures + MSW handlers acceptance tests.
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reviewApiHandlers, reviewApiUrl } from './reviewApiHandlers';
import {
  problemDetailsFixtures,
  reviewQueueResponseFixture,
  reviewStatsResponseFixture,
  reviewWorkspaceResponseFixture,
} from './reviewApiFixtures';

const server = setupServer(...reviewApiHandlers);

beforeAll(() => server.listen());
afterAll(() => server.close());

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

describe('review API MSW handlers (WP-CS004R-01 fixtures)', () => {
  it('serves the queue fixture with paging fields', async () => {
    const res = await fetch(reviewApiUrl.queue);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual(reviewQueueResponseFixture);
    expect(body).toHaveProperty('hasMore');
  });

  it('serves the workspace fixture with an ETag header', async () => {
    const res = await fetch(reviewApiUrl.workspace(reviewId));
    expect(res.status).toBe(200);
    expect(res.headers.get('etag')).toBe(`"${reviewWorkspaceResponseFixture.review.rowVersion}"`);
    expect((await res.json()).fields).toHaveLength(3);
  });

  it('serves stats, audit, and all mutation endpoints with contract DTO shapes', async () => {
    const stats = await (await fetch(reviewApiUrl.stats)).json();
    expect(stats).toEqual(reviewStatsResponseFixture);

    const audit = await (await fetch(reviewApiUrl.audit(reviewId))).json();
    expect(audit.items[0].eventType).toBe('ReviewCreated');
    expect(audit).toHaveProperty('hasMore');

    const unlock = await fetch(reviewApiUrl.unlock(reviewId), { method: 'POST' });
    expect(unlock.status).toBe(204);

    const draft = await (await fetch(reviewApiUrl.draft(reviewId), { method: 'POST' })).json();
    expect(draft).toMatchObject({ reviewId, rowVersion: expect.any(String) });

    const approve = await (await fetch(reviewApiUrl.approve(reviewId), { method: 'POST' })).json();
    expect(approve.reviewStatus).toBe('Approved');

    const reject = await (await fetch(reviewApiUrl.reject(reviewId), { method: 'POST' })).json();
    expect(reject.reviewStatus).toBe('Rejected');

    const assign = await (await fetch(reviewApiUrl.assign(reviewId), { method: 'POST' })).json();
    expect(assign).toHaveProperty('assignedToName');

    const reassign = await (await fetch(reviewApiUrl.reassign(reviewId), { method: 'POST' })).json();
    expect(reassign).toHaveProperty('newReviewer');
  });

  it('serves ProblemDetails samples for 422/409/423 with contract fields', async () => {
    const v422 = await (await fetch('/api/v1/reviews/error-samples/422')).json();
    expect(v422).toEqual(problemDetailsFixtures.validation422);
    expect(v422.errors[0].field).toBe('fields[TotalAmount]');

    const c409 = await (await fetch('/api/v1/reviews/error-samples/409')).json();
    expect(c409.currentStatus).toBe('InReview');

    const l423 = await (await fetch('/api/v1/reviews/error-samples/423')).json();
    expect(l423).toHaveProperty('lockedBy');
    expect(l423).toHaveProperty('expiresAt');
  });
});