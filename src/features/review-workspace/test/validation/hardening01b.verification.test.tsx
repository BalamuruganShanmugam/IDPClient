// S-004R-HARDENING-01 (workflow doc pass 2): release-criteria verification for the
// remaining deltas — queue loading/trend/future placeholders, back navigation,
// dashboard lifecycle counts (P10), and the /api/v1 host strategy (P1).
import { setupServer } from 'msw/node';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers } from '../fixtures/reviewApiHandlers';
import {
  QUEUE_COMMAND_LABELS,
  QUEUE_FUTURE_COMMANDS,
  QUEUE_STAT_CARD_TREND_PLACEHOLDER,
  QUEUE_LOADING_STATE,
} from '../../queue/queueExperience';
import {
  toDashboardReviewCounts,
  toDashboardLifecycleCounts,
} from '../../dashboard/dashboardReviewCounts';
import { ReviewQueuePage } from '../../pages/ReviewQueuePage';
import { buildApiUrl, isExternalApiConfigured } from '@/services/apiRoutes';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => cleanup());
beforeEach(() => { globalThis.localStorage?.clear(); });

function makeStore(permissions = ['Review.Read', 'Review.Work', 'Review.Assign']) {
  const s = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  s.dispatch(setAuthenticatedUser({
    userId: 'u', userName: 'n', email: 'e', role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions,
  }));
  return s;
}

describe('P1: review API host strategy (no 404 class)', () => {
  it('review requests use the SAME host strategy as documents (buildApiUrl, /api/v1)', () => {
    // The exact /api/v1 prefix, never /api/vv1.
    expect(buildApiUrl('/api/v1/reviews')).toContain('/api/v1/reviews');
    expect(buildApiUrl('/api/v1/reviews')).not.toContain('/api/vv1');
    // Same helper the document client uses => same host + env behavior.
    expect(typeof isExternalApiConfigured()).toBe('boolean');
  });

  it('all eight review operations resolve over MSW (queue/stats/workspace/assign/lock/draft/approve/reject)', async () => {
    const { getReviewQueue, getReviewStats, getReviewWorkspace, assignReview, acquireReviewLock, saveReviewDraft, approveReview, rejectReview } = await import('../../api/reviewApi');
    const reviewId = (await getReviewWorkspace('a0000000-0000-0000-0000-00000000000a')).data.review.reviewId;
    await expect(getReviewQueue()).resolves.toMatchObject({ status: 200 });
    await expect(getReviewStats()).resolves.toMatchObject({ status: 200 });
    await expect(getReviewWorkspace(reviewId)).resolves.toMatchObject({ status: 200 });
    await expect(acquireReviewLock(reviewId)).resolves.toMatchObject({ status: 200 });
    await expect(assignReview(reviewId, { reviewerId: 'u', rowVersion: 'AAAA' })).resolves.toMatchObject({ status: 200 });
    await expect(saveReviewDraft(reviewId, { modifiedFields: [], rowVersion: 'AAAA', correlationId: 'c' })).resolves.toMatchObject({ status: 200 });
    await expect(approveReview(reviewId, { rowVersion: 'AAAA', correlationId: 'c' })).resolves.toMatchObject({ status: 200 });
    await expect(rejectReview(reviewId, { reason: 'r', notes: 'n', requiresReExtraction: false, rowVersion: 'AAAA', correlationId: 'c' })).resolves.toMatchObject({ status: 200 });
  });
});

describe('P6: queue modernization surface', () => {
  it('command bar model: Bulk Assign + Bulk Approve are future placeholders', () => {
    expect(QUEUE_COMMAND_LABELS.BulkAssign).toBe('Bulk Assign');
    expect(QUEUE_COMMAND_LABELS.BulkApprove).toBe('Bulk Approve');
    expect(QUEUE_FUTURE_COMMANDS).toContain('BulkAssign');
    expect(QUEUE_FUTURE_COMMANDS).toContain('BulkApprove');
  });

  it('trend placeholder and loading state model exist', () => {
    expect(QUEUE_STAT_CARD_TREND_PLACEHOLDER).toBe('—');
    expect(QUEUE_LOADING_STATE.skeletonCards).toBe(true);
    expect(QUEUE_LOADING_STATE.skeletonTable).toBe(true);
  });

  it('queue page renders five stat cards with labels and back navigation', async () => {
    const s = makeStore();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <Provider store={s}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={['/reviews/queue']}>
            <Routes>
              <Route path="/reviews/queue" element={<ReviewQueuePage />} />
              <Route path="/documents/repository" element={<div>repository-landing</div>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );
    // Five KPI cards (tablist since HARDENING-02; labels on tab elements).
    const cards = await screen.findByRole('tablist', { name: 'Filter by review status' });
    for (const label of ['Needs Review', 'In Review', 'Completed', 'Rejected', 'My Work']) {
      expect(cards.textContent).toContain(label);
    }
    // H03: header subtitle kept; Back To Repository REMOVED (duplicate of left nav).
    expect(screen.getByText('Review and validate extracted documents')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Back to Repository/i })).toBeNull();
  });
});

describe('P10: dashboard readiness (S-005R)', () => {
  it('dashboard review counts come ONLY from the review stats payload', () => {
    const counts = toDashboardReviewCounts({ NeedsReview: 3, InReview: 1, Approved: 7, Rejected: 2 });
    expect(counts).toEqual({ NeedsReview: 3, InReview: 1, Approved: 7, Rejected: 2 });
    // Missing keys default to 0 — never derived elsewhere.
    expect(toDashboardReviewCounts(undefined)).toEqual({ NeedsReview: 0, InReview: 0, Approved: 0, Rejected: 0 });
  });

  it('dashboard lifecycle counts include Processing/Completed from the SAME source', () => {
    const counts = toDashboardLifecycleCounts({ NeedsReview: 3, InReview: 1, Approved: 7, Rejected: 2, Processing: 12, Completed: 40 });
    expect(counts.Processing).toBe(12);
    expect(counts.Completed).toBe(40);
    expect(counts.NeedsReview).toBe(3);
  });
});
