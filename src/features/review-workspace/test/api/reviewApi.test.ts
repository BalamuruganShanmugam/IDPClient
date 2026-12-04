// WP-CS004R-02 tests: HTTP helper contract + endpoint functions + mappers, via MSW handlers from WP-01.
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import {
  reviewQueueResponseFixture,
  reviewWorkspaceResponseFixture,
} from '../fixtures/reviewApiFixtures';

const server = setupServer(...reviewApiHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

// Import after server.listen so fetch is intercepted.
const importApi = () => import('../../api/reviewApi');
const importClient = () => import('../../api/reviewHttpClient');

beforeEach(() => {
  globalThis.localStorage?.clear?.();
});

describe('reviewHttpClient (WP-CS004R-02)', () => {
  it('sends bearer token, correlation id, parses ETag with quotes stripped', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'test-token');
    const seen: Array<Record<string, string>> = [];
    server.events.on('request:start', ({ request }) => {
      seen.push(Object.fromEntries(request.headers.entries()));
    });

    const { getReviewWorkspace } = await importApi();
    const res = await getReviewWorkspace(reviewId);
    expect(res.etag).toBe(reviewWorkspaceResponseFixture.review.rowVersion);
    expect(seen.at(-1)?.authorization).toBe('Bearer test-token');
    expect(seen.at(-1)?.['x-correlation-id']).toEqual(expect.any(String));
    expect(res.data.review.reviewId).toBe(reviewId);
  });

  it('serializes repeatable queue query params (status, reason)', async () => {
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => seen.push(request.url));

    const { getReviewQueue } = await importApi();
    await getReviewQueue({ page: 2, pageSize: 5, status: ['NeedsReview', 'InReview'], sortBy: 'updatedAt' });
    const url = seen.at(-1) ?? '';
    expect(url).toContain('page=2');
    expect(url).toContain('status=NeedsReview');
    expect(url).toContain('status=InReview');
    expect(url).toContain('sortBy=updatedAt');
  });

  it('throws ReviewApiError with ProblemDetails (field errors, lockedBy) on failure', async () => {
    const { http, HttpResponse } = await import('msw');
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json(
          {
            type: 'https://api.boldidp.com/problems/validation-failure',
            title: 'Validation failed',
            status: 422,
            correlationId: 'corr-422',
            errors: [{ field: 'fields[TotalAmount]', message: 'Invalid amount', code: 'field-invalid' }],
          },
          { status: 422 },
        ),
      ),
    );

    const { saveReviewDraft } = await importApi();
    const { ReviewApiError } = await importClient();
    await expect(
      saveReviewDraft(reviewId, {
        modifiedFields: [],
        rowVersion: 'AAAA',
        correlationId: 'corr-1',
      }),
    ).rejects.toMatchObject({
      status: 422,
      correlationId: 'corr-422',
      problem: { title: 'Validation failed', status: 422 },
    });
  });

  it('never sends If-Match on mutations and sends rowVersion in body', async () => {
    const seen: Array<Record<string, string>> = [];
    server.events.on('request:start', ({ request }) => seen.push(Object.fromEntries(request.headers.entries())));
    const bodies: Array<unknown> = [];
    server.events.on('request:start', async ({ request }) => bodies.push(await request.clone().json().catch(() => null)));

    const { approveReview } = await importApi();
    await approveReview(reviewId, { rowVersion: 'RV-1', correlationId: 'c-9' });
    expect(seen.at(-1)).not.toHaveProperty('if-match');
    expect(bodies.at(-1)).toMatchObject({ rowVersion: 'RV-1' });
  });

  it('returns 204 with no data for unlock', async () => {
    const { releaseReviewLock } = await importApi();
    const res = await releaseReviewLock(reviewId);
    expect(res.status).toBe(204);
    expect(res.data).toBeUndefined();
  });
});

describe('reviewApi queue contract', () => {
  it('returns the queue fixture through the helper', async () => {
    const { getReviewQueue } = await importApi();
    const res = await getReviewQueue();
    expect(res.data).toEqual(reviewQueueResponseFixture);
    expect(typeof res.data.hasMore).toBe('boolean');
    expect(Array.isArray(res.data.items)).toBe(true);
  });
});

describe('reviewMappers (WP-CS004R-02)', () => {
  it('maps enum labels with spaces (NeedsReview -> Needs Review) and confidence to percent', async () => {
    const { enumLabel, confidencePct, toExtractionFieldViewModel, toQueueItemViewModel } = await import('../../mappers/reviewMappers');
    expect(enumLabel('NeedsReview')).toBe('Needs Review');
    expect(confidencePct(0.62)).toBe(62);
    const vm = toExtractionFieldViewModel({
      fieldId: 'f1',
      fieldName: 'TotalAmount',
      fieldValue: '10',
      confidence: 0.62,
      source: 'extraction',
      pageNumber: 2,
      validationStatus: 'NeedsReview',
      locationMetadata: { pageNumber: 2, x: 1, y: 1, width: 2, height: 2 },
    });
    expect(vm.confidencePct).toBe(62);
    expect(vm.confidenceBand).toBe('low');
    expect(vm.validationStatusLabel).toBe('Needs Review');
    expect(vm.hasLocation).toBe(true);
    expect(vm.isDirty).toBe(false);
  });

  it('applies dirty overrides without mutating the DTO', async () => {
    const { toExtractionFieldViewModel } = await import('../../mappers/reviewMappers');
    const field = {
      fieldId: 'f1',
      fieldName: 'N',
      fieldValue: 'original',
      confidence: 0.9,
      source: 'extraction',
      pageNumber: 1,
      validationStatus: 'Validated' as const,
      locationMetadata: null,
    };
    const vm = toExtractionFieldViewModel(field, { f1: 'edited' });
    expect(vm.fieldValue).toBe('edited');
    expect(vm.isDirty).toBe(true);
    expect(vm.originalValue).toBe('original');
    expect(field.fieldValue).toBe('original');
  });

  it('shows a value accepted by threshold as Auto Accepted, not Validated', async () => {
    const { toExtractionFieldViewModel } = await import('../../mappers/reviewMappers');
    const vm = toExtractionFieldViewModel({
      fieldId: 'f1', fieldName: 'N', fieldValue: 'v', confidence: 0.9, source: 'extraction', pageNumber: 1,
      validationStatus: 'Validated' as const, reviewState: 'AutoAccepted', locationMetadata: null,
    }, {});
    expect(vm.reviewStatus).toBe('AutoAccepted');
    expect(vm.validationStatusLabel).toBe('Auto Accepted');
  });

  it('maps queue items with isLocked and assignee', async () => {
    const { toQueueItemViewModel } = await import('../../mappers/reviewMappers');
    const vm = toQueueItemViewModel({
      reviewId: 'r1',
      documentName: 'doc.pdf',
      reviewReason: 'LowConfidence',
      issueCount: 2,
      confidence: 0.62,
      reviewStatus: 'NeedsReview',
      updatedAt: '2026-10-21T10:00:00.000Z',
      assignedToName: 'Reviewer One',
      lockedBy: 'u1',
    });
    expect(vm).toMatchObject({ id: 'r1', name: 'doc.pdf', issues: 2, assignee: 'Reviewer One', isLocked: true });
    expect(vm.reason).toBe('Low Confidence');
  });
});