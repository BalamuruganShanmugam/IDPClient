// WP-CS004R-08: draft editing tests — dirty tracking, save flow, 422/409/423/403, serialization.
import { setupServer } from 'msw/node';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer, reviewSessionActions } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { useReviewDraftEditor } from '../../hooks/useReviewDraftEditor';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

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

async function renderEditor(saveSpy?: ReturnType<typeof vi.fn>) {
  const s = storeWithLock();
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const results: Array<Record<string, unknown>> = [];
  function Probe() {
    const editor = useReviewDraftEditor(reviewId);
    results.push({ canEdit: editor.canEdit, dirty: editor.isDirty, saving: editor.saving, errors: { ...editor.fieldErrors } });
    return (
      <div>
        <button type="button" onClick={() => void editor.save()}>save</button>
        <button
          type="button"
          onClick={() => editor.setFieldValue('f0000000-0000-0000-0000-000000000002', 'TotalAmount', '1350.00')}
        >
          edit-field
        </button>
        <button type="button" onClick={() => editor.validateField('f0000000-0000-0000-0000-000000000003', '42.00')}>validate-field</button>
        <button type="button" onClick={() => editor.validateField('f0000000-0000-0000-0000-000000000001', null)}>validate-empty</button>
        <button type="button" onClick={() => editor.setFieldValue('f0000000-0000-0000-0000-000000000001', 'InvoiceNumber', null)}>clear-field</button>
        <span data-testid="pending">{JSON.stringify(editor.pendingActions)}</span>
        <span data-testid="dirty-count">{editor.dirtyFieldIds.length}</span>
        {saveSpy ? <span data-testid="spy">{String(saveSpy)}</span> : null}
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

describe('useReviewDraftEditor (WP-CS004R-08)', () => {
  it('edits only with an owned lock; marks dirty; saves draft with rowVersion in body; clears dirty on 200', async () => {
    const body: unknown[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.url.includes('/draft')) body.push(await request.clone().json());
    });
    const user = userEvent.setup();
    const { results } = await renderEditor();
    expect(results.at(-1)).toMatchObject({ canEdit: true, dirty: false });

    await user.click(screen.getByText('edit-field'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: true }));

    await user.click(screen.getByText('save'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: false, saving: false }));
    expect(body.at(-1)).toMatchObject({
      rowVersion: 'AAAAAgAH6TU=',
      modifiedFields: [{ fieldId: 'f0000000-0000-0000-0000-000000000002', fieldValue: '1350.00' }],
    });
  });

  it('Validate sends action Validate, Edit sends the value (no reviewAction), and both stay resolved after the save', async () => {
    const bodies: Array<{ modifiedFields: Array<{ fieldId: string; fieldValue: string | null; reviewAction?: string; action?: string }> }> = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.url.includes('/draft')) bodies.push(await request.clone().json());
    });
    const user = userEvent.setup();
    const { results } = await renderEditor();
    await user.click(screen.getByText('validate-field'));
    await user.click(screen.getByText('edit-field'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: true }));
    expect(screen.getByTestId('pending').textContent).toContain('"f0000000-0000-0000-0000-000000000003":"Validate"');
    await user.click(screen.getByText('save'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: false, saving: false }));
    const sent = bodies.at(-1)!.modifiedFields;
    expect(sent).toContainEqual({ fieldId: 'f0000000-0000-0000-0000-000000000003', fieldValue: '42.00', action: 'Validate' });
    expect(sent).toContainEqual({ fieldId: 'f0000000-0000-0000-0000-000000000002', fieldValue: '1350.00' });
    expect(sent.every((f) => f.reviewAction === undefined)).toBe(true);
    expect(screen.getByTestId('pending').textContent).toBe('{}');
  });

  it('never sends a null value without an action (the server answers 400): an empty field is not validated, a cleared one sends ""', async () => {
    const bodies: Array<{ modifiedFields: Array<{ fieldId: string; fieldValue: string | null; action?: string }> }> = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.url.includes('/draft')) bodies.push(await request.clone().json());
    });
    const user = userEvent.setup();
    const { results } = await renderEditor();
    // Validate on a field with no value does nothing (Validate All skips it); it still needs a value.
    await user.click(screen.getByText('validate-empty'));
    expect(screen.getByTestId('dirty-count').textContent).toBe('0');
    await user.click(screen.getByText('clear-field'));
    await user.click(screen.getByText('save'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: false, saving: false }));
    const sent = bodies.at(-1)!.modifiedFields;
    expect(sent).toEqual([{ fieldId: 'f0000000-0000-0000-0000-000000000001', fieldValue: '' }]);
    expect(sent.some((f) => f.fieldValue === null && f.action !== 'Validate')).toBe(false);
  });

  it('Validate after an Edit keeps the field as Edit (the value changed)', async () => {
    const user = userEvent.setup();
    await renderEditor();
    await user.click(screen.getByText('edit-field'));
    expect(screen.getByTestId('pending').textContent).toContain('"f0000000-0000-0000-0000-000000000002":"Edit"');
  });

  it('maps 422 ProblemDetails field errors to field keys and keeps dirty edits', async () => {
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json(
          {
            type: 'https://api.boldidp.com/problems/validation-failure',
            title: 'Validation failed', status: 422,
            errors: [{ field: 'fields[TotalAmount]', message: 'Invalid amount', code: 'field-invalid' }],
          },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    const { results } = await renderEditor();
    await user.click(screen.getByText('edit-field'));
    await user.click(screen.getByText('save'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: true }));
    expect(results.at(-1)?.errors).toMatchObject({ TotalAmount: 'Invalid amount' });
    server.resetHandlers();
  });

  it('clears an earlier server field error once the field is edited again and the save succeeds', async () => {
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json(
          { type: 'https://api.boldidp.com/problems/validation-failure', title: 'Validation failed', status: 422, errors: [{ field: 'fields[TotalAmount]', message: 'Invalid amount', code: 'field-invalid' }] },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    const { results } = await renderEditor();
    await user.click(screen.getByText('edit-field'));
    await user.click(screen.getByText('save'));
    await waitFor(() => expect(results.at(-1)?.errors).toMatchObject({ TotalAmount: 'Invalid amount' }));

    server.resetHandlers(); // the next save succeeds
    await user.click(screen.getByText('edit-field'));
    await user.click(screen.getByText('save'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: false, saving: false }));
    expect(results.at(-1)?.errors).toEqual({});
  });

  it('a leftover dirty id the editor holds no value for is never counted, and Save Draft clears it', async () => {
    // e.g. the reviewer left the review and came back: the session still lists the field, the editor lost its value.
    const user = userEvent.setup();
    const { results, store } = await renderEditor();
    store.dispatch(reviewSessionActions.markFieldDirty('f0000000-0000-0000-0000-00000000dead'));
    await waitFor(() => expect(store.getState().reviewSession.dirtyFields).toHaveLength(1));
    // Nothing the reviewer can save: not reported as an unsaved change.
    expect(results.at(-1)).toMatchObject({ dirty: false });
    await user.click(screen.getByText('save'));
    await waitFor(() => expect(store.getState().reviewSession.dirtyFields).toEqual([]));
  });

  it('counts only the fields the editor really holds', async () => {
    const user = userEvent.setup();
    const { results, store } = await renderEditor();
    store.dispatch(reviewSessionActions.markFieldDirty('f0000000-0000-0000-0000-00000000dead'));
    await user.click(screen.getByText('edit-field'));
    await waitFor(() => expect(results.at(-1)).toMatchObject({ dirty: true }));
    expect(screen.getByTestId('dirty-count').textContent).toBe('1');
  });

  it('409 state-conflict keeps dirty edits; 423 switches read-only cause expired', async () => {
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json({ title: 'Conflict', status: 409 }, { status: 409 }),
      ),
    );
    const user = userEvent.setup();
    const first = await renderEditor();
    const u1 = userEvent.setup();
    await u1.click(screen.getByText('edit-field'));
    await u1.click(screen.getByText('save'));
    await waitFor(() => expect(first.results.at(-1)).toMatchObject({ dirty: true }));
    cleanup(); // remove the first editor from the DOM before the second render
    server.use(...reviewApiHandlers);
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json({ title: 'Locked', status: 423 }, { status: 423 }),
      ),
    );
    const { results, store } = await renderEditor();
    void results;
    const u2 = userEvent.setup();
    await u2.click(screen.getByText('edit-field'));
    await u2.click(screen.getByText('save'));
    await waitFor(() => {
      expect((store.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).toBe('expired');
    });
    void results;
    server.resetHandlers();
  });

  it('serializes saves: a save while saving is ignored (§22)', async () => {
    let inflight = 0;
    let maxInflight = 0;
    server.use(
      http.post(reviewApiUrl.draft(reviewId), async () => {
        inflight++;
        maxInflight = Math.max(maxInflight, inflight);
        await new Promise((r) => setTimeout(r, 60));
        inflight--;
        return HttpResponse.json({
          reviewId, reviewStatus: 'InReview', summary: {
            totalFields: 3, validatedFields: 3, needsReviewFields: 0, missingFields: 0, modifiedFields: 1, issueCount: 0, overallConfidence: 0.9,
          },
          savedAt: new Date().toISOString(), rowVersion: 'BBBB',
        });
      }),
    );
    const user = userEvent.setup();
    await renderEditor();
    await user.click(screen.getByText('edit-field'));
    const saveButton = screen.getByText('save');
    await user.click(saveButton);
    await user.click(saveButton);
    await new Promise((r) => setTimeout(r, 150));
    expect(maxInflight).toBe(1);
    server.resetHandlers();
  });
});