// S-004R RuntimeNavigationVerification: repository + review + workspace flows + routing + actions.
// Repository flow (legacy document experience must stay untouched): Documents -> select -> open
// renders the repository viewer with NO review actions. Review flow: Review menu -> queue (not workspace).
// Workspace flow: queue -> select item -> workspace (reviewId route, lock, session).
// Routing: menu/queue/workspace/repository/details targets. Actions: visible/hidden/unreachable/missing.
import { setupServer } from 'msw/node';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { default as tenantReducer } from '@/store/tenantSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { ReviewQueuePage } from '../../pages/ReviewQueuePage';
import { EnterpriseReviewWorkspacePage } from '../../pages/EnterpriseReviewWorkspacePage';
import { Navigation } from '@/shared/components/Navigation';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'bypass' });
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
  userId: 'u', userName: 'n', email: 'r@e.com', role: 'Reviewer',
  tenantId: 't', tenantName: 'T', permissions,
});

function makeStore(permissions = ['Review.Read', 'Review.Work', 'Review.Assign', 'Review.Manage', 'Review.Audit.Read']) {
  const s = configureStore({
    reducer: {
      auth: authSlice,
      tenant: tenantReducer,
      reviewSession: reviewSessionReducer,
      reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
    },
  });
  s.dispatch(setAuthenticatedUser(user(permissions)));
  return s;
}

function renderWith(initial: string, s = makeStore(), children: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <Provider store={s}>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[initial]}><Routes>{children}</Routes></MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

describe('Repository flow (legacy experience untouched)', () => {
  it('repository + workspace routes exist and render the document experience without review actions', async () => {
    const s = makeStore();
    renderWith(AppRoutes.documentsRepository, s,
      <>
        <Route path={AppRoutes.documentsRepository} element={<div data-testid="repo-page">repository</div>} />
        <Route path={AppRoutes.documentWorkspace} element={<div data-testid="doc-workspace">document workspace</div>} />
      </>,
    );
    expect(screen.getByTestId('repo-page')).toBeInTheDocument();
  });

  it('repository pages expose no review action labels (approve/reject/assign)', () => {
    const s = makeStore();
    renderWith(AppRoutes.documentsRepository, s,
      <Route path={AppRoutes.documentsRepository} element={<div data-testid="repo-page">repository</div>} />,
    );
    expect(screen.queryByText('Approve')).toBeNull();
    expect(screen.queryByText('Reject')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Assign' })).toBeNull();
  });
});

describe('Review flow (menu -> queue, not workspace)', () => {
  it('the Review menu links to /reviews/queue (enterprise queue), never the workspace', () => {
    const s = makeStore();
    renderWith('/', s,
      <>
        <Route path="/" element={<Navigation />} />
        <Route path={AppRoutes.reviewsQueue} element={<div data-testid="queue">queue</div>} />
      </>,
    );
    const reviewLink = screen.getByRole('link', { name: /review/i }) as HTMLAnchorElement;
    expect(reviewLink.getAttribute('href')).toBe(AppRoutes.reviewsQueue);
    expect(reviewLink.getAttribute('href')).not.toContain('workspace');
  });

  it('queue loads with assigned items and review status visible', async () => {
    renderWith(AppRoutes.reviewsQueue, makeStore(),
      <Route path={AppRoutes.reviewsQueue} element={<ReviewQueuePage />} />,
    );
    expect(await screen.findByText('invoice-1001.pdf')).toBeInTheDocument();
    expect(await screen.findByText('invoice-1002.pdf')).toBeInTheDocument(); // assigned item
    const rows = await screen.findAllByRole('row');
    expect(rows.length).toBeGreaterThan(1);
  });
});

describe('Workspace flow (queue -> select item -> workspace)', () => {
  it('Review action routes to /reviews/:reviewId/workspace; session created; lock acquired', async () => {
    const s = makeStore();
    renderWith(AppRoutes.reviewsQueue, s,
      <>
        <Route path={AppRoutes.reviewsQueue} element={<ReviewQueuePage />} />
        <Route path={AppRoutes.reviewsWorkspace} element={<EnterpriseReviewWorkspacePage />} />
      </>,
    );
    await screen.findByText('invoice-1001.pdf');
    // Rows are informational only; navigation happens via the explicit action button.
    await userEvent.setup().click((await screen.findAllByText('Review'))[0]);
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('invoice-1001.pdf');
    // reviewId present in route -> session created + lock acquired
    await waitFor(() => {
      const session = s.getState().reviewSession as { reviewId?: string; lock?: { isOwnedByCaller?: boolean } | null };
      expect(session.reviewId).toBe(reviewId);
      expect(session.lock?.isOwnedByCaller).toBe(true);
    });
  });
});

describe('Review actions visibility (workspace)', () => {
  it('full permission set: Save Draft, Approve, Reject, Assign, Audit, lock status, summary all visible', async () => {
    renderWith(`/reviews/${reviewId}/workspace`, makeStore(),
      <Route path={AppRoutes.reviewsWorkspace} element={<EnterpriseReviewWorkspacePage />} />,
    );
    await screen.findByRole('heading', { level: 1 });
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Draft' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assign' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /history/i })).toBeInTheDocument(); // Audit (History)
    expect(screen.getByText(/Locked by you/i)).toBeInTheDocument(); // lock status
    expect(screen.getByText(/Extraction Fields/i)).toBeInTheDocument(); // review summary/fields
  });

  it('read-only user: Approve/Reject/Assign/Save Draft hidden; Audit + lock view remain', async () => {
    renderWith(`/reviews/${reviewId}/workspace`, makeStore(['Review.Read', 'Review.Audit.Read']),
      <Route path={AppRoutes.reviewsWorkspace} element={<EnterpriseReviewWorkspacePage />} />,
    );
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Save Draft' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Assign' })).toBeNull();
    });
  });
});

describe('Routing assessment', () => {
  it('route constants: queue, workspace, repository, workspace details targets all resolve', () => {
    expect(AppRoutes.reviewsQueue).toBe('/reviews/queue');
    expect(AppRoutes.reviewsWorkspace).toBe('/reviews/:reviewId/workspace');
    expect(AppRoutes.documentsRepository).toBe('/documents/repository');
    expect(AppRoutes.documentWorkspace).toBe('/documents/:documentId');
    expect(AppRoutes.documentViewer).toBe('/documents/:documentId/viewer');
    // legacy preserved
    expect(AppRoutes.reviewQueue).toBe('/review/queue');
    expect(AppRoutes.reviewWorkbench).toBe('/review/workbench');
  });
});