// V1 completion flow end to end: resolve every field -> Approve -> confirm -> toast + navigate to the Review Queue.
import { setupServer } from 'msw/node';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { ReviewOutcomeNotice } from '../../components/ReviewOutcomeNotice';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'bypass' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).revokeObjectURL ??= () => undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).Worker ??= class { postMessage() {} terminate() {} addEventListener() {} removeEventListener() {} };
});
afterEach(() => { server.resetHandlers(); cleanup(); });
afterAll(() => server.close());

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;
const me = 'u1000000-0000-0000-0000-000000000001';

function Queue() {
  const loc = useLocation();
  return <div><span data-testid="queue-url">{`${loc.pathname}${loc.search}`}</span><ReviewOutcomeNotice /></div>;
}

async function renderWorkspace() {
  const store = configureStore({ reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer } });
  store.dispatch(setAuthenticatedUser({ userId: me, userName: 'Reviewer One', email: 'r@e.com', role: 'Reviewer', tenantId: 't1', tenantName: 'Acme', permissions: ['Review.Read', 'Review.Work'] }));
  const mod = await import('../../pages/EnterpriseReviewWorkspacePage');
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <Provider store={store}>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[{ pathname: `/reviews/${reviewId}/workspace`, state: { fromQueue: '?status=NeedsReview&page=2' } }]}>
          <Routes>
            <Route path="/reviews/:reviewId/workspace" element={<mod.EnterpriseReviewWorkspacePage />} />
            <Route path="/reviews/queue" element={<Queue />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
  return { qc };
}

/** Validate the two unresolved fields (the 'Validated' filter chip also starts with "Validate", so match by field). */
async function resolveAllFields(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Validate TotalAmount' }));
  await user.click(await screen.findByRole('button', { name: 'Validate DueDate' }));
}

/** Lock owned by the reviewer, so Approve / Reject are available. */
const ownedLock = () => http.post(reviewApiUrl.lock(':reviewId'), () => HttpResponse.json({
  reviewId, lockedBy: me, lockedByName: 'Reviewer One', acquiredAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 300_000).toISOString(),
}));

describe('Reject -> Rejected -> Review Queue', () => {
  it('returns to the queue with the rejection notice', async () => {
    server.use(
      ownedLock(),
      http.post(reviewApiUrl.reject(':reviewId'), () => HttpResponse.json({ reviewId, reviewStatus: 'Rejected', rejectedBy: me, rejectedAt: new Date().toISOString(), reason: 'Other', requiresReExtraction: false, documentStatus: 'Rejected' })),
    );
    await renderWorkspace();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject review' });
    await user.selectOptions(within(dialog).getByLabelText(/Reason/), 'Other');
    await user.type(within(dialog).getByLabelText('Rejection comments'), 'Illegible scan');
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(screen.getByTestId('queue-url')).toHaveTextContent('/reviews/queue?status=NeedsReview&page=2'));
    expect(await screen.findByRole('status')).toHaveTextContent('Document rejected successfully.');
  });

  it('Save Draft from inside the Reject dialog saves the edits, clears the warning, and then rejects with the NEW rowVersion', async () => {
    let rejectBody: Record<string, unknown> | undefined;
    server.use(
      ownedLock(),
      http.post(reviewApiUrl.draft(':reviewId'), () => HttpResponse.json({ reviewId, reviewStatus: 'InReview', summary: reviewWorkspaceResponseFixture.summary, savedAt: new Date().toISOString(), rowVersion: 'NEWVERSION=' }, { headers: { ETag: '"NEWVERSION="' } })),
      http.post(reviewApiUrl.reject(':reviewId'), async ({ request }) => {
        rejectBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ reviewId, reviewStatus: 'Rejected', rejectedBy: me, rejectedAt: new Date().toISOString(), reason: 'Other', requiresReExtraction: false, documentStatus: 'Rejected' });
      }),
    );
    await renderWorkspace();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Validate TotalAmount' }));
    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject review' });
    await user.click(within(dialog).getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(within(dialog).queryByText(/unsaved field change/)).toBeNull());
    await user.selectOptions(within(dialog).getByLabelText(/Reason/), 'Other');
    await user.type(within(dialog).getByLabelText('Rejection comments'), 'Poor scan');
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(screen.getByTestId('queue-url')).toHaveTextContent('/reviews/queue'));
    expect(rejectBody?.rowVersion).toBe('NEWVERSION=');
  });

  it('after Validate + Save Draft on the page, the Reject dialog shows no unsaved-change warning', async () => {
    const saved = new Set<string>();
    server.use(
      ownedLock(),
      http.get(reviewApiUrl.workspace(':reviewId'), () => HttpResponse.json({
        ...reviewWorkspaceResponseFixture,
        fields: reviewWorkspaceResponseFixture.fields.map((f) => (saved.has(f.fieldId) ? { ...f, validationStatus: 'Validated' } : f)),
      }, { headers: { ETag: '"AAAAAgAH6TU="' } })),
      http.post(reviewApiUrl.draft(':reviewId'), async ({ request }) => {
        ((await request.json()) as { modifiedFields: Array<{ fieldId: string }> }).modifiedFields.forEach((m) => saved.add(m.fieldId));
        return HttpResponse.json({ reviewId, reviewStatus: 'InReview', summary: reviewWorkspaceResponseFixture.summary, savedAt: new Date().toISOString(), rowVersion: 'AAAAAgAH6TU=' }, { headers: { ETag: '"AAAAAgAH6TU="' } });
      }),
    );
    await renderWorkspace();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Validate TotalAmount' }));
    await user.click(await screen.findByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(saved.size).toBe(1));
    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject review' });
    expect(within(dialog).queryByText(/unsaved field change/)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Save Draft' })).toBeNull();
  });

  it('keeps Reject disabled until reason and comments are given, even with edits pending', async () => {
    server.use(ownedLock());
    await renderWorkspace();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Validate TotalAmount' }));
    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject review' });
    const reject = () => within(dialog).getByRole('button', { name: 'Reject' });
    expect(reject()).toBeDisabled();
    await user.selectOptions(within(dialog).getByLabelText(/Reason/), 'Other');
    expect(reject()).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Rejection comments'), 'No');
    expect(reject()).toBeEnabled();
  });

  it('a draft that fails to save inside the Reject dialog shows the reason and does not reject', async () => {
    let rejected = false;
    server.use(
      ownedLock(),
      http.post(reviewApiUrl.draft(':reviewId'), () => HttpResponse.json(
        { type: 'x', title: 'Validation failed', status: 422, errors: [{ field: 'fields[TotalAmount]', message: 'Invalid amount', code: 'field-invalid' }] },
        { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
      )),
      http.post(reviewApiUrl.reject(':reviewId'), () => { rejected = true; return HttpResponse.json({}); }),
    );
    await renderWorkspace();
    const user = userEvent.setup();
    const total = await screen.findByLabelText('TotalAmount value');
    await user.clear(total);
    await user.type(total, 'abc');
    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject review' });
    await user.click(within(dialog).getByRole('button', { name: 'Save Draft' }));
    expect(await within(dialog).findByText(/Draft not saved: Invalid amount/)).toBeInTheDocument();
    expect(rejected).toBe(false);
    expect(screen.queryByTestId('queue-url')).toBeNull();
  });
});
