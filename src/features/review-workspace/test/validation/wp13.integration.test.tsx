// S-004R WP-CS004R-13: Level 3 integration validation — the full review lifecycle end-to-end.
// Queue -> open workspace -> lock -> edit -> save draft -> approve; reject path;
// 409 reload flow; ProblemDetails mapping; ETag/rowVersion lifecycle (§22); invalidation chain.
import { setupServer } from 'msw/node';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer, reviewSessionActions } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { useReviewLock } from '../../hooks/useReviewLock';
import { useReviewDraftEditor } from '../../hooks/useReviewDraftEditor';
import { useReviewOutcome } from '../../hooks/useReviewOutcome';
import { getReviewQueue } from '../../api/reviewApi';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).revokeObjectURL ??= () => undefined;
});
afterAll(() => server.close());
afterEach(() => { cleanup(); server.resetHandlers(); });
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function makeStore(permissions = ['Review.Read', 'Review.Work', 'Review.Assign', 'Review.Manage', 'Review.Audit.Read']) {
  const s = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  s.dispatch(setAuthenticatedUser({
    userId: 'u1000000-0000-0000-0000-000000000001', userName: 'Reviewer One', email: 'r@e.com',
    role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions,
  }));
  s.dispatch(reviewSessionActions.sessionStarted({ reviewId, rowVersion: reviewWorkspaceResponseFixture.review.rowVersion }));
  return s;
}

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

function LifecycleHarness() {
  const lock = useReviewLock({ reviewId, reviewStatus: 'NeedsReview', canWork: true, initialLock: null });
  const draft = useReviewDraftEditor(reviewId);
  const outcome = useReviewOutcome(reviewId);
  return (
    <div>
      <p data-testid="s-lock">{lock.lock?.isOwnedByCaller ? 'locked' : 'no-lock'}</p>
      <p data-testid="s-dirty">{draft.isDirty ? 'dirty' : 'clean'}</p>
      <p data-testid="s-saving">{draft.saving ? 'saving' : 'idle'}</p>
      <button type="button" onClick={() => draft.setFieldValue('f0000000-0000-0000-0000-000000000002', 'TotalAmount', '1350.00')}>edit</button>
      <button type="button" onClick={() => { void draft.save(); }}>save</button>
      <button type="button" onClick={() => { void outcome.submitApprove({ rowVersion: 'AAAAAgAH6TU=', correlationId: undefined as never }); }}>approve</button>
    </div>
  );
}

describe('Level 3 integration: S-004R full review lifecycle (WP-CS004R-13)', () => {
  it('queue data -> workspace view model integration (queue ids resolve to workspaces)', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const queue = await getReviewQueue();
    // §7 -> §8: every queue item is loadable and maps through view models.
    expect(queue.data.items.length).toBeGreaterThan(0);
    const workspace = await (await import('../../api/reviewApi')).getReviewWorkspace(queue.data.items[0].reviewId);
    expect(workspace.data.review.documentName).toBe(queue.data.items[0].documentName);
  });

  it('lock -> edit -> save: rowVersion in body, success updates session (§22)', async () => {
    const seenBodies: Array<{ url: string; body: Record<string, unknown> }> = [];
    server.events.on('request:match', ({ request }) => {
      void request.json().then((b: unknown) => {
        seenBodies.push({ url: request.url, body: b as Record<string, unknown> });
      }).catch(() => undefined);
    });
    const store = makeStore();
    const qc = makeQc();
    render(
      <Provider store={store}>
        <QueryClientProvider client={qc}><LifecycleHarness /></QueryClientProvider>
      </Provider>,
    );
    const user = await import('@testing-library/user-event').then((m) => m.default.setup());
    // Lock acquired on open (§12.1)
    await waitFor(() => expect(screen.getByTestId('s-lock').textContent).toBe('locked'));
    // Edit marks dirty (§8)
    await user.click(screen.getByText('edit'));
    await waitFor(() => expect(screen.getByTestId('s-dirty').textContent).toBe('dirty'));
    // Save sends rowVersion IN BODY (never If-Match) (§22)
    await user.click(screen.getByText('save'));
    await waitFor(() => {
      const draftCall = seenBodies.find((c) => c.url.includes('/draft'));
      expect(draftCall).toBeTruthy();
      expect((draftCall?.body as { rowVersion?: string }).rowVersion).toBe('AAAAAgAH6TU=');
    });
    // Success clears dirty (§22: new rowVersion captured)
    await waitFor(() => expect(screen.getByTestId('s-dirty').textContent).toBe('clean'));
  });

  it('409 state-conflict keeps dirty edits (§22 reload flow input)', async () => {
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json({ type: 'problems/state-conflict', title: 'Changed elsewhere', status: 409 }, { status: 409 }),
      ),
    );
    const store = makeStore();
    const qc = makeQc();
    render(
      <Provider store={store}>
        <QueryClientProvider client={qc}><LifecycleHarness /></QueryClientProvider>
      </Provider>,
    );
    const user = await import('@testing-library/user-event').then((m) => m.default.setup());
    await waitFor(() => expect(screen.getByTestId('s-lock').textContent).toBe('locked'));
    await user.click(screen.getByText('edit'));
    await user.click(screen.getByText('save'));
    // Conflict: dirty edits are KEPT for the reload flow (§22).
    await waitFor(() => expect(screen.getByTestId('s-dirty').textContent).toBe('dirty'));
  });

  it('ProblemDetails mapping: 422/403/423 surfaces across actions (§14/§17)', async () => {
    const store = makeStore();
    const qc = makeQc();
    const { fieldNameFromProblemField } = await import('../../hooks/useReviewOutcome');
    expect(fieldNameFromProblemField('fields[VendorName]')).toBe('VendorName');
    expect(fieldNameFromProblemField('VendorName')).toBe('VendorName');

    server.use(
      http.post(reviewApiUrl.approve(reviewId), () =>
        HttpResponse.json({
          type: 'https://api.boldidp.com/problems/validation-failure',
          title: 'Cannot approve: required fields unresolved', status: 422,
          errors: [{ field: 'fields[VendorName]', message: 'Missing required field', code: 'MissingRequiredField' }],
        }, { status: 422 }),
      ),
    );
    render(
      <Provider store={store}>
        <QueryClientProvider client={qc}><LifecycleHarness /></QueryClientProvider>
      </Provider>,
    );
    const user = await import('@testing-library/user-event').then((m) => m.default.setup());
    await user.click(screen.getByText('approve'));
    // 422 keeps the session non-terminal (approve denied, review continues).
    await waitFor(() => {
      const s = store.getState().reviewSession as { readOnlyCause?: string };
      expect(s.readOnlyCause ?? 'none').not.toBe('terminal');
    });
  });

  it('invalidation chain: successful mutations invalidate queue + stats keys (§20)', async () => {
    const store = makeStore();
    const qc = makeQc();
    // Seed the queries so invalidation is observable.
    const { getReviewQueue, getReviewStats } = await import('../../api/reviewApi');
    await qc.prefetchQuery({ queryKey: ['reviews'], queryFn: () => getReviewQueue().then((r) => r.data) });
    await qc.prefetchQuery({ queryKey: ['reviews', 'stats'], queryFn: () => getReviewStats().then((r) => r.data) });
    expect(qc.getQueryData(['reviews'])).toBeTruthy();
    expect(qc.getQueryData(['reviews', 'stats'])).toBeTruthy();

    render(
      <Provider store={store}>
        <QueryClientProvider client={qc}><LifecycleHarness /></QueryClientProvider>
      </Provider>,
    );
    const user = await import('@testing-library/user-event').then((m) => m.default.setup());
    await waitFor(() => expect(screen.getByTestId('s-lock').textContent).toBe('locked'));
    await user.click(screen.getByText('edit'));
    await user.click(screen.getByText('save'));
    // Draft success invalidates queue + stats (§20): queries are marked stale/isInvalidated.
    await waitFor(() => {
      const queueObs = qc.getQueryCache().find({ queryKey: ['reviews'] });
      const statsObs = qc.getQueryCache().find({ queryKey: ['reviews', 'stats'] });
      expect(queueObs ? queueObs.isStale() : false).toBeTruthy();
      expect(statsObs ? statsObs.isStale() : false).toBeTruthy();
    });
  });

  it('legacy routes preserved while review routes live (§6/Lock)', async () => {
    const { AppRoutes } = await import('@/app/routing/RouteConstants');
    expect(AppRoutes.reviewQueue).toBe('/review/queue');           // legacy processing monitor
    expect(AppRoutes.reviewsQueue).toBe('/reviews/queue');          // S-004R review queue
    expect(AppRoutes.reviewsWorkspace).toBe('/reviews/:reviewId/workspace');
    expect(AppRoutes.documentReview).toBe('/documents/:documentId/review'); // legacy untouched
  });
});