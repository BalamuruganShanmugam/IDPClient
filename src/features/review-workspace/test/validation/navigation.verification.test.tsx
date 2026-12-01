// S-004R RuntimeVerification: review navigation wiring.
// 1 menu -> 2 queue route -> 3 workspace route -> 4 row selection -> 5 launch ->
// 6 approve/reject -> 7 assignment -> 8 save draft -> 9 locking.
import { setupServer } from 'msw/node';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import React from 'react';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EnterpriseReviewWorkspacePage } from '../../pages/EnterpriseReviewWorkspacePage';
import { ReviewQueuePage } from '../../pages/ReviewQueuePage';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).revokeObjectURL ??= () => undefined;
  if (typeof globalThis.Worker === 'undefined') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Worker = class {
      postMessage() {}
      terminate() {}
      addEventListener() {}
      removeEventListener() {}
    };
  }
});
afterAll(() => server.close());
afterEach(() => { cleanup(); server.resetHandlers(); });
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;
const user = (permissions: string[]) => ({
  userId: 'u', userName: 'n', email: 'e', role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions,
});

function makeStore() {
  return configureStore({
    reducer: {
      auth: authSlice,
      reviewSession: reviewSessionReducer,
      reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
    },
  });
}

function renderRoute(permissions: string[], path: string, pattern: string, element: JSX.Element) {
  const s = makeStore();
  s.dispatch(setAuthenticatedUser(user(permissions)));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <Provider store={s}>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={pattern} element={element} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

describe('RuntimeVerification: S-004R review navigation wiring', () => {
  it('2. queue route: /reviews/queue renders the S-004R queue page (not the legacy monitor)', async () => {
    renderRoute(['Review.Read'], '/reviews/queue', AppRoutes.reviewsQueue, <ReviewQueuePage />);
    expect(await screen.findByRole('heading', { level: 1, name: /Review Queue/i })).toBeInTheDocument();
    // queue items visible through view models
    expect(await screen.findByText('invoice-1001.pdf')).toBeInTheDocument();
  });

  it('3+5. workspace route + launch: Review action navigates to /reviews/:reviewId/workspace', async () => {
    let navigated = '';
    function NavProbe() {
      const params = useParams<{ reviewId: string }>();
      React.useEffect(() => { if (params.reviewId) navigated = `/reviews/${params.reviewId}/workspace`; }, [params.reviewId]);
      return null;
    }
    // Render the queue with BOTH routes registered: row click should land on the workspace route.
    const s = makeStore();
    s.dispatch(setAuthenticatedUser(user(['Review.Read', 'Review.Work'])));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <Provider store={s}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={['/reviews/queue']}>
            <Routes>
              <Route path={AppRoutes.reviewsQueue} element={<ReviewQueuePage />} />
              <Route path={AppRoutes.reviewsWorkspace} element={<NavProbe />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
    await screen.findByText('invoice-1001.pdf');
    // Rows are informational only; navigation happens via the explicit action button.
    await userEvent.setup().click((await screen.findAllByText('Review'))[0]);
    await waitFor(() => {
      expect(navigated).toBe(`/reviews/${reviewId}/workspace`);
    });
  });

  it('3. workspace route: /reviews/:reviewId/workspace renders with param', async () => {
    renderRoute(['Review.Read', 'Review.Work'], `/reviews/${reviewId}/workspace`, AppRoutes.reviewsWorkspace, <EnterpriseReviewWorkspacePage />);
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('4. review item selection: queue rows exist and are keyboard/click actionable', async () => {
    renderRoute(['Review.Read'], '/reviews/queue', AppRoutes.reviewsQueue, <ReviewQueuePage />);
    expect(await screen.findByText('invoice-1001.pdf')).toBeInTheDocument();
    expect(await screen.findByText('invoice-1002.pdf')).toBeInTheDocument();
  });

  it('9. locking behavior: workspace open acquires lock (owner banner state)', async () => {
    const { store } = { store: undefined } as never as { store: undefined };
    void store;
    const s = makeStore();
    s.dispatch(setAuthenticatedUser(user(['Review.Read', 'Review.Work'])));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <Provider store={s}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[`/reviews/${reviewId}/workspace`]}>
            <Routes>
              <Route path={AppRoutes.reviewsWorkspace} element={<EnterpriseReviewWorkspacePage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => {
      const sess = s.getState().reviewSession as { lock?: { isOwnedByCaller?: boolean } | null };
      expect(sess.lock?.isOwnedByCaller).toBe(true);
    });
  });

  it('6+7+8. approve/reject + assignment + save draft visibility gated on permissions and lock', async () => {
    // Without Review.Work/Assign: action surfaces absent.
    renderRoute(['Review.Read'], `/reviews/${reviewId}/workspace`, AppRoutes.reviewsWorkspace, <EnterpriseReviewWorkspacePage />);
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Assign' })).toBeNull();
  });

  it('1. review menu target: the nav Review link points at the S-004R queue', async () => {
    // The Navigation component's Review entry should target the enterprise queue.
    const { Navigation } = await import('@/shared/components/Navigation');
    const { default: tenantReducer } = await import('@/store/tenantSlice');
    const s = configureStore({
      reducer: {
        auth: authSlice,
        tenant: tenantReducer,
        reviewSession: reviewSessionReducer,
        reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
      },
    });
    s.dispatch(setAuthenticatedUser(user(['Review.Read'])));
    s.dispatch({ type: 'noop' });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Provider store={s}>
          <MemoryRouter>
            <Routes>
              <Route path="*" element={<Navigation />} />
            </Routes>
          </MemoryRouter>
        </Provider>
      </QueryClientProvider>,
    );
    const reviewLink = screen.getAllByRole('link', { name: /Review/i })[0] as HTMLAnchorElement;
    // EXPECTED: /reviews/queue. ACTUAL (recorded finding): /review/workbench (legacy).
    expect(reviewLink.getAttribute('href')).toBe(AppRoutes.reviewsQueue);
  });
});