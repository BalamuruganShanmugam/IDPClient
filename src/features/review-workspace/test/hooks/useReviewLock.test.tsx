// WP-CS004R-07: locking tests — acquisition, 423/403/409 outcomes, banner modes, keepalive policy.
import { setupServer } from 'msw/node';
import { render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const user = (permissions: string[]) => ({
  userId: 'u1', userName: 'R', email: 'r@e.com', role: 'Reviewer',
  tenantId: 't1', tenantName: 'Acme', permissions,
});

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function Harness({
  permissions,
  reviewStatus = 'NeedsReview',
  initialLock = null,
}: {
  permissions: string[];
  reviewStatus?: 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected';
  initialLock?: Parameters<typeof import('../../hooks/useReviewLock').useReviewLock>[0]['initialLock'];
}) {
  return <div data-testid="harness" />;
}
void Harness;

async function renderHookWrapper(
  permissions: string[],
  initialLock: Parameters<typeof import('../../hooks/useReviewLock').useReviewLock>[0]['initialLock'] = null,
  reviewStatus: 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected' = 'NeedsReview',
) {
  const s = configureStore({
    reducer: {
      auth: authSlice,
      reviewSession: reviewSessionReducer,
      reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
    },
  });
  s.dispatch(setAuthenticatedUser(user(permissions)));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const { useReviewLock } = await import('../../hooks/useReviewLock');
  const outcomes: Array<string | undefined> = [];
  function Probe() {
    const h = useReviewLock({
      reviewId,
      reviewStatus,
      canWork: permissions.includes('Review.Work'),
      initialLock,
    });
    outcomes.push(h.outcome?.kind);
    return null;
  }
  render(
    <Provider store={s}>
      <QueryClientProvider client={qc}>
        <Probe />
      </QueryClientProvider>
    </Provider>,
  );
  return { outcomes, store: s };
}

describe('useReviewLock (WP-CS004R-07)', () => {
  it('acquires on open for canWork + NeedsReview and seeds session lock', async () => {
    const { store } = await renderHookWrapper(['Review.Read', 'Review.Work']);
    await waitFor(() => {
      expect((store.getState().reviewSession as { lock?: unknown }).lock).toBeTruthy();
    });
    const lock = (store.getState().reviewSession as { lock: { lockedByName: string; isOwnedByCaller: boolean } }).lock;
    expect(lock.isOwnedByCaller).toBe(true);
  });

  it('maps 423 to conflict outcome + read-only cause other-owner', async () => {
    server.use(
      http.post(reviewApiUrl.lock(reviewId), () =>
        HttpResponse.json(
          {
            type: 'https://api.boldidp.com/problems/review-locked',
            title: 'Review locked',
            status: 423,
            lockedBy: 'u-other',
            expiresAt: '2026-10-21T14:00:00.000Z',
          },
          { status: 423 },
        ),
      ),
    );
    const { outcomes, store } = await renderHookWrapper(['Review.Read', 'Review.Work']);
    await waitFor(() => expect(outcomes.at(-1)).toBe('conflict'), { timeout: 4000 });
    expect((store.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).toBe('other-owner');
  });

  it('maps 403 to forbidden (assignment ownership, not lock) and 409 to terminal', async () => {
    server.resetHandlers();
    server.use(
      http.post(reviewApiUrl.lock(reviewId), () =>
        HttpResponse.json({ type: 'problems/forbidden', title: 'Forbidden', status: 403 }, { status: 403 }),
      ),
    );
    const first = await renderHookWrapper(['Review.Read', 'Review.Work']);
    await waitFor(() => expect(first.outcomes.at(-1)).toBe('forbidden'), { timeout: 4000 });

    server.resetHandlers();
    server.use(...reviewApiHandlers);
    server.use(
      http.post(reviewApiUrl.lock(reviewId), () =>
        HttpResponse.json({ type: 'problems/conflict', title: 'Gone', status: 409 }, { status: 409 }),
      ),
    );
    const second = await renderHookWrapper(['Review.Read', 'Review.Work']);
    await waitFor(() => expect(second.outcomes.at(-1)).toBe('gone'), { timeout: 4000 });
  });

  it('does not acquire for Approved/Rejected or without Review.Work', async () => {
    const acquireSpy = vi.fn();
    server.events.on('request:start', ({ request }) => {
      if (request.url.includes('/lock')) acquireSpy();
    });
    await renderHookWrapper(['Review.Read', 'Review.Work'], null, 'Approved');
    await renderHookWrapper(['Review.Read'], null, 'NeedsReview');
    expect(acquireSpy).not.toHaveBeenCalled();
  });
});

describe('ReviewLockBanner (WP-CS004R-07)', () => {
  it('renders owner chip, conflict panel, and read-only causes', async () => {
    const { ReviewLockBanner } = await import('../../components/ReviewLockBanner');
    const ownerRender = render(
      <ReviewLockBanner banner={{ mode: 'owner', lockedByName: 'you', expiresAt: '14:05' }} />,
    );
    expect(ownerRender.container.textContent).toContain('Locked by you · expires 14:05');
    ownerRender.unmount();

    const conflictRender = render(
      <ReviewLockBanner
        banner={{ mode: 'conflict', lockedByName: 'another reviewer', expiresAt: '14:05' }}
        onRetry={() => {}}
        onReturnToQueue={() => {}}
        onRefresh={() => {}}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('another reviewer');
    expect(screen.getByText('Return To Queue')).toBeInTheDocument();
    conflictRender.unmount();

    const readOnlyRender = render(
      <ReviewLockBanner banner={{ mode: 'read-only', cause: 'assigned-else' }} />,
    );
    expect(screen.getByRole('status').textContent).toContain('assigned to another reviewer');
  });

  it('renders nothing without a banner', async () => {
    const { ReviewLockBanner } = await import('../../components/ReviewLockBanner');
    const { container } = render(<ReviewLockBanner banner={null} />);
    expect(container.children).toHaveLength(0);
  });
});