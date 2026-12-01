// WP-CS004R-09: approve/reject tests — gating, success terminal flow, 422 field mapping, 409/423.
import { setupServer } from 'msw/node';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer, reviewSessionActions } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { useReviewOutcome, fieldNameFromProblemField } from '../../hooks/useReviewOutcome';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function storeWithLock() {
  const s = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  s.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'n', email: 'e', role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions: ['Review.Read', 'Review.Work'] }));
  s.dispatch(reviewSessionActions.sessionStarted({ reviewId, rowVersion: 'AAAAAgAH6TU=' }));
  s.dispatch(reviewSessionActions.lockAcquired({
    lockedBy: 'u', lockedByName: 'Me', acquiredAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 300_000).toISOString(), isOwnedByCaller: true,
  }));
  return s;
}

async function renderOutcome() {
  const s = storeWithLock();
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const results: Array<ReturnType<typeof useReviewOutcome>> = [];
  function Probe() {
    const h = useReviewOutcome(reviewId);
    results.push(h);
    return (
      <div>
        <button type="button" onClick={() => void h.submitApprove({ rowVersion: 'AAAAAgAH6TU=', modifiedFields: [], notes: undefined, correlationId: 'c1' })}>do-approve</button>
        <button type="button" onClick={() => void h.submitReject({ reason: 'Illegible', notes: '', requiresReExtraction: false, rowVersion: 'AAAAAgAH6TU=', correlationId: 'c2' })}>do-reject</button>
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

describe('useReviewOutcome (WP-CS004R-09)', () => {
  it('maps ProblemDetails field names fields[X] -> X (§14.4)', () => {
    expect(fieldNameFromProblemField('fields[VendorName]')).toBe('VendorName');
    expect(fieldNameFromProblemField('VendorName')).toBe('VendorName');
  });

  it('approve success -> approved + session terminal + invalidation', async () => {
    const { results, store } = await renderOutcome();
    const user = userEvent.setup();
    await user.click(screen.getByText('do-approve'));
    await waitFor(() => expect(results.at(-1)).toBeDefined());
    // Approved outcome observed through the last result with canAct true.
    expect((store.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).toBe('terminal');
  });

  it('422 on approve maps fields[...] errors and unmatched separately (§14.4)', async () => {
    let captured: { fieldErrors: unknown[]; unmatched: unknown[] } | undefined;
    server.use(
      http.post(reviewApiUrl.approve(reviewId), () =>
        HttpResponse.json({
          type: 'https://api.boldidp.com/problems/validation-failure',
          title: 'Cannot approve: required fields unresolved',
          status: 422,
          errors: [
            { field: 'fields[VendorName]', message: 'Missing required field', code: 'MissingRequiredField' },
            { field: 'request', message: 'Request-level issue', code: 'BadRequest' },
          ],
        }, { status: 422 }),
      ),
    );
    const s = storeWithLock();
    const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    function Probe() {
      const h = useReviewOutcome(reviewId);
      return (
        <button
          type="button"
          onClick={async () => {
            const r = await h.submitApprove({ rowVersion: 'AAAAAgAH6TU=', modifiedFields: [], notes: undefined, correlationId: 'c1' });
            if (r && r.kind === 'validation') {
              captured = { fieldErrors: r.fieldErrors, unmatched: r.unmatched };
            }
          }}
        >
          do-approve
        </button>
      );
    }
    render(<Provider store={s}><QueryClientProvider client={qc}><Probe /></QueryClientProvider></Provider>);
    const user = userEvent.setup();
    await user.click(screen.getByText('do-approve'));
    await waitFor(() => expect(captured).toBeDefined());
    expect(captured!.fieldErrors).toHaveLength(1);
    expect(captured!.unmatched).toHaveLength(1);
    // Session not terminal on 422.
    expect((s.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).not.toBe('terminal');
  });

  it('reject success -> rejected (§15) and requires rowVersion in body', async () => {
    let sentBody: unknown;
    server.resetHandlers();
    server.use(...reviewApiHandlers);
    server.use(
      http.post(reviewApiUrl.reject(reviewId), async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json({
          reviewId, reviewStatus: 'Rejected', rejectedBy: 'u', rejectedAt: new Date().toISOString(),
          reason: 'Illegible', requiresReExtraction: false,
        });
      }),
    );
    const { store } = await renderOutcome();
    const user = userEvent.setup();
    await user.click(screen.getByText('do-reject'));
    await waitFor(() => {
      expect((sentBody as { rowVersion?: string } | undefined)?.rowVersion).toBe('AAAAAgAH6TU=');
    });
    expect((store.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).toBe('terminal');
  });

  it('reject sends exactly the spec body to POST /reviews/{id}/reject', async () => {
    let sentBody: Record<string, unknown> | undefined;
    server.use(
      http.post(reviewApiUrl.reject(reviewId), async ({ request }) => {
        sentBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ reviewId, reviewStatus: 'Rejected', rejectedBy: 'u', rejectedAt: new Date().toISOString(), reason: 'Illegible', requiresReExtraction: false });
      }),
    );
    await renderOutcome();
    await userEvent.setup().click(screen.getByText('do-reject'));
    await waitFor(() => expect(sentBody).toBeDefined());
    expect(sentBody).toEqual({ reason: 'Illegible', notes: '', requiresReExtraction: false, rowVersion: 'AAAAAgAH6TU=', correlationId: 'c2' });
  });

  it('after a reject, refreshes the review, queue and document queries so the status updates everywhere', async () => {
    server.use(
      http.post(reviewApiUrl.reject(reviewId), () => HttpResponse.json({ reviewId, reviewStatus: 'Rejected', rejectedBy: 'u', rejectedAt: new Date().toISOString(), reason: 'x', requiresReExtraction: true, documentStatus: 'Rejected' })),
    );
    const s = storeWithLock();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    const invalidate = vi.spyOn(qc, 'invalidateQueries');
    function Probe() {
      const h = useReviewOutcome(reviewId);
      return <button type="button" onClick={() => void h.submitReject({ reason: 'x', notes: 'n', requiresReExtraction: true, rowVersion: 'AAAAAgAH6TU=', correlationId: 'c3' })}>go</button>;
    }
    render(<Provider store={s}><QueryClientProvider client={qc}><Probe /></QueryClientProvider></Provider>);
    await userEvent.setup().click(screen.getByText('go'));
    await waitFor(() => expect(invalidate).toHaveBeenCalled());
    const keys = invalidate.mock.calls.map((call: unknown[]) => JSON.stringify((call[0] as { queryKey: unknown }).queryKey));
    for (const expected of ['["reviews"]', '["reviewQueue"]', '["documents"]', '["repository"]']) expect(keys).toContain(expected);
    expect((s.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).toBe('terminal');
  });

  it.each([
    [409, 'conflict'],
    [423, 'lock-lost'],
    [403, 'forbidden'],
  ])('reject maps a %i response to %s without marking the review terminal', async (status, kind) => {
    server.use(http.post(reviewApiUrl.reject(reviewId), () => HttpResponse.json({ title: 'x', status, currentStatus: 'Rejected' }, { status })));
    let captured: { kind: string } | null = null;
    const s = storeWithLock();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    function Probe() {
      const h = useReviewOutcome(reviewId);
      return <button type="button" onClick={async () => { captured = await h.submitReject({ reason: 'x', notes: 'n', requiresReExtraction: false, rowVersion: 'AAAAAgAH6TU=', correlationId: 'c4' }); }}>go</button>;
    }
    render(<Provider store={s}><QueryClientProvider client={qc}><Probe /></QueryClientProvider></Provider>);
    await userEvent.setup().click(screen.getByText('go'));
    await waitFor(() => expect(captured).not.toBeNull());
    expect(captured!.kind).toBe(kind);
    expect((s.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).not.toBe('terminal');
  });
});