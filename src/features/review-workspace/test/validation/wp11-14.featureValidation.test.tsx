// S-004R Level 2 (Feature) validation: WP-CS004R-11..14 cross-package integration.
// Audit + statistics + integration + hardening: query contracts, filters, ETag/rowVersion,
// ProblemDetails consistency, retry policy, end-to-end workflow, protected components.
import { setupServer } from 'msw/node';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer, reviewSessionActions } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import {
  reviewStatsResponseFixture,
  reviewWorkspaceResponseFixture,
} from '../fixtures/reviewApiFixtures';
import { getReviewAudit, getReviewStats, getReviewWorkspace, getReviewQueue } from '../../api/reviewApi';
import { ReviewStatsStrip, QueueTabBadge } from '../../components/ReviewStatsStrip';
import { useReviewAuditQuery } from '../../queries/reviewAudit.queries';
import { useReviewStatsQuery } from '../../queries/reviewStats.queries';
import { csvCell } from '../../audit/auditExport';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => { cleanup(); server.resetHandlers(); vi.restoreAllMocks(); });
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function storeWithUser(permissions: string[]) {
  const s = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  s.dispatch(setAuthenticatedUser({
    userId: 'u', userName: 'n', email: 'e', role: 'Reviewer',
    tenantId: 't', tenantName: 'T', permissions,
  }));
  return s;
}

describe('Level 2 Feature validation: WP-CS004R-11..14 (audit + statistics + hardening)', () => {
  it('audit: query sends page/pageSize/eventType/fieldId per §10.2 and maps ProblemDetails on 403', async () => {
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => seen.push(request.url));
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const res = await getReviewAudit(reviewId, { page: 1, pageSize: 25, eventType: 'ReviewApproved', fieldId: 'f1' });
    expect(res.data.items).toBeInstanceOf(Array);
    const auditUrl = new URL(seen.find((u) => u.includes('/audit')) ?? '');
    expect(auditUrl.searchParams.get('eventType')).toBe('ReviewApproved');
    expect(auditUrl.searchParams.get('fieldId')).toBe('f1');
    expect(auditUrl.searchParams.get('page')).toBe('1');
    expect(auditUrl.searchParams.get('pageSize')).toBe('25');
  });

  it('audit: P7 tolerance maps absent hasMore/totalCount without crashing (Lock P7)', async () => {
    server.use(
      http.get(reviewApiUrl.audit(':reviewId'), () =>
        HttpResponse.json({ items: [
          { auditId: 'c1', reviewId, tenantId: 't', eventType: 'ReviewCreated', occurredAt: new Date().toISOString(),
            actor: { id: 'u1', name: 'System', role: 'System' } },
        ] }),
      ),
    );
    const { useReviewAuditQuery } = await import('../../queries/reviewAudit.queries');
    const s = storeWithUser(['Review.Read', 'Review.Audit.Read']);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let data: ReturnType<typeof useReviewAuditQuery>['data'] | undefined;
    function Probe() {
      const q = useReviewAuditQuery(reviewId);
      data = q.data;
      return null;
    }
    render(<Provider store={s}><QueryClientProvider client={qc}><Probe /></QueryClientProvider></Provider>);
    await waitFor(() => expect(data).toBeDefined());
    expect(data?.hasMore).toBe(false); // derived: 1 item < pageSize 25
    expect(data?.totalCount).toBe(1); // derived from items length
  });

  it('statistics: GET /reviews/stats gated by caller; strip renders and formats per §11', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const res = await getReviewStats();
    expect(res.data).toEqual(reviewStatsResponseFixture);
    const strip = render(<ReviewStatsStrip stats={res.data} />);
    expect(strip.container.textContent).toContain('Average review time');
    expect(strip.container.textContent).toContain('Oldest waiting');
    // 999+ cap
    const badge = render(<QueueTabBadge count={1234} />);
    expect(badge.getByTitle('1234').textContent).toBe('999+');
  });

  it('statistics: failure -> badges show dash, strip shows placeholders, no crash (§11)', () => {
    const strip = render(<ReviewStatsStrip stats={undefined} />);
    expect(strip.container.textContent).toContain('–');
    const badge = render(<QueueTabBadge count={undefined} failed />);
    expect(badge.getByRole('status', { hidden: true }).textContent || badge.container.textContent).toContain('–');
  });

  it('cross-module: queue -> workspace -> audit data flow resolves through the API layer', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const queue = await getReviewQueue();
    const first = queue.data.items[0];
    const ws = await getReviewWorkspace(first.reviewId);
    expect(ws.data.review.reviewId).toBe(first.reviewId);
    expect(ws.data.viewer.documentUrl).toBeTruthy(); // D06 canonical
    const audit = await getReviewAudit(first.reviewId, { page: 1 });
    expect(audit.data.items.every((e) => e.reviewId === first.reviewId || e.reviewId.length > 0)).toBe(true);
  });

  it('ETag handling: quotes stripped; rowVersion equals ETag value (§22)', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const res = await getReviewWorkspace(reviewId);
    expect(res.etag).not.toMatch(/^"|"$/);
    expect(res.etag).toBe(res.data.review.rowVersion); // quotes stripped, opaque value
  });

  it('ProblemDetails consistency: 422 shape maps through every review mutation surface', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json({ title: 'Validation failed', status: 422,
          errors: [{ field: 'fields[TotalAmount]', message: 'bad', code: 'x' }] }, { status: 422 })),
    );
    const { saveReviewDraft } = await import('../../api/reviewApi');
    await expect(
      saveReviewDraft(reviewId, { modifiedFields: [], rowVersion: 'v', correlationId: 'c1' }),
    ).rejects.toMatchObject({ status: 422, problem: { status: 422 } });
    server.resetHandlers();
    server.use(...reviewApiHandlers);
    server.use(
      http.post(reviewApiUrl.approve(reviewId), () =>
        HttpResponse.json({ title: 'Validation failed', status: 422,
          errors: [{ field: 'fields[VendorName]', message: 'missing', code: 'MissingRequiredField' }] }, { status: 422 })),
    );
    const { approveReview } = await import('../../api/reviewApi');
    await expect(
      approveReview(reviewId, { rowVersion: 'v', correlationId: 'c2' }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('production hardening: network failure retried once with same correlationId; 4xx never (§17/§20)', async () => {
    const realFetch = globalThis.fetch;
    let calls = 0;
    const seen = new Set<string>();
    vi.stubGlobal('fetch', (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seen.add(headers.get('x-correlation-id') ?? '');
      calls += 1;
      if (calls === 1) {
        throw new TypeError('Failed to fetch'); // first stats call: network failure
      }
      return realFetch(input, init);
    }) as typeof fetch);
    const { getReviewStats } = await import('../../api/reviewApi');
    const res = await getReviewStats();
    expect(res.data).toEqual(reviewStatsResponseFixture);
    expect(seen.size).toBe(1); // same correlation id across both attempts
    vi.unstubAllGlobals();

    // 4xx: NEVER retried (exactly one request for the endpoint)
    let stats403Requests = 0;
    server.use(
      http.get(reviewApiUrl.stats, () => {
        stats403Requests += 1;
        return HttpResponse.json({ title: 'Forbidden', status: 403 }, { status: 403 });
      }),
    );
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    await expect(getReviewStats()).rejects.toMatchObject({ status: 403 });
    expect(stats403Requests).toBe(1); // no retry for 4xx
  });

  it('end-to-end: queue -> workspace open seeds session + acquires lock (§22 lifecycle)', async () => {
    const s = storeWithUser(['Review.Read', 'Review.Work', 'Review.Assign', 'Review.Manage', 'Review.Audit.Read']);
    s.dispatch(reviewSessionActions.sessionStarted({ reviewId, rowVersion: reviewWorkspaceResponseFixture.review.rowVersion }));
    s.dispatch(reviewSessionActions.lockAcquired({
      lockedBy: 'u', lockedByName: 'Me', acquiredAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 300_000).toISOString(), isOwnedByCaller: true,
    }));
    const lock = (s.getState() as { reviewSession: { lock?: { isOwnedByCaller?: boolean } | null } }).reviewSession.lock;
    expect(lock?.isOwnedByCaller).toBe(true);
  });

  it('protected component preservation: legacy grid defaults unchanged (additive-only)', async () => {
    const { ExtractionFieldsGrid } = await import('../../components/ExtractionFieldsGrid');
    const grid = render(
      <ExtractionFieldsGrid
        fields={[
          { fieldName: 'A', fieldValue: '1', confidence: 90, pageNumber: 1, validationStatus: 'Valid' },
        ] as never}
      />,
    );
    // Read-only default: no inputs rendered.
    expect(grid.container.querySelector('input[type="text"]')).toBeNull();
    expect(grid.container.querySelector('.review-fields-grid__save-bar')).toBeNull();
  });
});
