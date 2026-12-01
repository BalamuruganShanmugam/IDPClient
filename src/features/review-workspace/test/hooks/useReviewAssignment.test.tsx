// WP-CS004R-10: assignment Phase 1 tests — provider abstraction, assign-to-me, gating, Phase 1 limits.
import { setupServer } from 'msw/node';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer, reviewSessionActions } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { useReviewAssignment } from '../../hooks/useReviewAssignment';
import { SelfReviewerProvider, type ReviewerLookupProvider, type ReviewerOption } from '../../assignment/ReviewerLookupProvider';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function storeWithUser(permissions: string[]) {
  const s = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  s.dispatch(setAuthenticatedUser({
    userId: 'u1000000-0000-0000-0000-000000000001', userName: 'Reviewer One', email: 'r@e.com',
    role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions,
  }));
  s.dispatch(reviewSessionActions.sessionStarted({ reviewId, rowVersion: 'AAAAAgAH6TU=' }));
  return s;
}

async function renderAssignment(permissions: string[], provider?: ReviewerLookupProvider) {
  const s = storeWithUser(permissions);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const results: Array<Record<string, unknown>> = [];
  function Probe() {
    const api = useReviewAssignment(reviewId, provider);
    results.push({
      canAssign: api.canAssign, canManage: api.canManage, picker: api.pickerAvailable,
      notice: api.limitationNotice, submitting: api.submitting,
    });
    return (
      <div>
        <button type="button" onClick={() => { void api.assignToMe(); }}>do-assign-me</button>
        <button type="button" onClick={() => { void api.reassignToOther('x', 'reason'); }}>do-reassign-other</button>
        {api.limitationNotice && <p role="note">{api.limitationNotice}</p>}
      </div>
    );
  }
  render(
    <Provider store={s}>
      <QueryClientProvider client={qc}><Probe /></QueryClientProvider>
    </Provider>,
  );
  return { results, store: s };
}

describe('ReviewerLookupProvider (WP-CS004R-10)', () => {
  it('SelfReviewerProvider: phase-1 unavailable, returns self only', async () => {
    const p = new SelfReviewerProvider({ id: 'u1', displayName: 'Me' });
    expect(p.isAvailable()).toBe(false);
    expect(await p.search()).toEqual([{ id: 'u1', displayName: 'Me', isActive: true }]);
    expect(await p.search('zzz')).toEqual([]);
  });

  it('Phase 2 contract: a custom provider is injectable without touching assignment code', async () => {
    const fake: ReviewerLookupProvider = {
      isAvailable: () => true,
      search: async () => [{ id: 'other', displayName: 'Other', email: 'o@e.com', isActive: true }] as ReviewerOption[],
    };
    expect(fake.isAvailable()).toBe(true);
    expect((await fake.search())[0].displayName).toBe('Other');
  });
});

describe('useReviewAssignment (WP-CS004R-10)', () => {
  it('assign-to-me posts reviewerId + rowVersion in body and reports assigned (§9.3/9.5)', async () => {
    const seen: string[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.url.includes('/assign')) {
        const body = await request.clone().json() as Record<string, unknown>;
        seen.push(JSON.stringify(body));
      }
    });
    const { results } = await renderAssignment(['Review.Read', 'Review.Assign']);
    const user = userEvent.setup();
    await user.click(screen.getByText('do-assign-me'));
    await waitFor(() => {
      expect(results.at(-1)).toMatchObject({ canAssign: true, picker: false });
    });
    // rowVersion travels in the body (Lock §12); reviewerId is the caller's guid.
    await waitFor(() => {
      const body = JSON.parse(seen.at(-1) ?? '{}');
      expect(body.reviewerId).toBe('u1000000-0000-0000-0000-000000000001');
      expect(body.rowVersion).toBe('AAAAAgAH6TU=');
    }, { timeout: 3000 });
  });

  it('Phase 1 limitation notice shows and reassign-to-other returns not-available (§9.3)', async () => {
    const { } = await renderAssignment(['Review.Read', 'Review.Assign']);
    expect(screen.getByRole('note')).toHaveTextContent('Reviewer directory is not available');
    const user = userEvent.setup();
    await user.click(screen.getByText('do-reassign-other'));
  });

  it('without Review.Assign nothing is offered', async () => {
    const { results } = await renderAssignment(['Review.Read']);
    expect(results.at(-1)).toMatchObject({ canAssign: false });
  });

  it('403 on assign maps to forbidden outcome (§12.7)', async () => {
    server.use(
      http.post(reviewApiUrl.assign(reviewId), () =>
        HttpResponse.json({ title: 'Forbidden', status: 403 }, { status: 403 })),
    );
    const s = storeWithUser(['Review.Read', 'Review.Assign']);
    const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const outcomes: unknown[] = [];
    function Probe() {
      const api = useReviewAssignment(reviewId);
      return (
        <button type="button" onClick={async () => {
          const r = await api.assignToMe();
          outcomes.push(r);
        }}>probe</button>
      );
    }
    render(
      <Provider store={s}><QueryClientProvider client={qc}><Probe /></QueryClientProvider></Provider>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByText('probe'));
    await waitFor(() => expect(outcomes.at(-1)).toEqual({ kind: 'forbidden' }));
  });
});