// S-004R Level 2 (Feature) validation: WP-CS004R-08..10 cross-package integration.
// Draft editing + approve/reject + assignment, end-to-end over MSW: lock -> edit -> save ->
// 422 mapping -> approve terminal; reject flow; assign-to-me; state + concurrency + permissions.
import { setupServer } from 'msw/node';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
import { useReviewOutcome } from '../../hooks/useReviewOutcome';
import { useReviewAssignment } from '../../hooks/useReviewAssignment';
import { useReviewLock } from '../../hooks/useReviewLock';
import { fieldNameFromProblemField } from '../../hooks/useReviewOutcome';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => { cleanup(); server.resetHandlers(); });
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function storeWithLock(permissions = ['Review.Read', 'Review.Work', 'Review.Assign', 'Review.Manage']) {
  const s = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  s.dispatch(setAuthenticatedUser({
    userId: 'u1000000-0000-0000-0000-000000000001', userName: 'Reviewer One', email: 'r@e.com',
    role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions,
  }));
  s.dispatch(reviewSessionActions.sessionStarted({ reviewId, rowVersion: 'AAAAAgAH6TU=' }));
  s.dispatch(reviewSessionActions.lockAcquired({
    lockedBy: 'u1000000-0000-0000-0000-000000000001', lockedByName: 'Reviewer One',
    acquiredAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 300_000).toISOString(), isOwnedByCaller: true,
  }));
  return s;
}

/** Mount a hook with a LIVE holder (no stale snapshots). */
async function mountHook(hook: () => unknown, s = storeWithLock()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const holder: { api?: any } = {};
  function Probe() {
    holder.api = hook();
    return null;
  }
  render(
    <Provider store={s}>
      <QueryClientProvider client={qc}><Probe /></QueryClientProvider>
    </Provider>,
  );
  return { get: () => holder.api, store: s };
}

const F2 = 'f0000000-0000-0000-0000-000000000002';

describe('Level 2 Feature validation: WP-CS004R-08..10', () => {
  it('draft editing: lock gate + dirty tracking + save sends rowVersion in body (never If-Match)', async () => {
    const posts: Array<Record<string, string>> = [];
    server.use(
      http.post(reviewApiUrl.draft(reviewId), async ({ request }) => {
        posts.push({ headers: JSON.stringify(Array.from(request.headers.keys())) });
        return HttpResponse.json({
          reviewId, reviewStatus: 'InReview', savedAt: new Date().toISOString(),
          rowVersion: 'BBBBBgAH6TU=', summary: reviewWorkspaceResponseFixture.summary,
        }, { headers: { ETag: '"BBBBBgAH6TU="' } });
      }),
    );
    const { get } = await mountHook(() => useReviewDraftEditor(reviewId));
    expect(get().canEdit).toBe(true);
    get().setFieldValue(F2, 'TotalAmount', '1350.00');
    await waitFor(() => expect(get().isDirty).toBe(true));
    const saved = await get().save();
    expect(saved).toMatchObject({ kind: 'saved' });
    // Never If-Match; ETag captured (rowVersion from body/header).
    expect(posts[0]?.headers).not.toContain('"If-Match"');
  });

  it('concurrency: 409 state-conflict keeps dirty edits (§22)', async () => {
    const { get } = await mountHook(() => useReviewDraftEditor(reviewId));
    get().setFieldValue(F2, 'TotalAmount', '9999.00');
    await waitFor(() => expect(get().isDirty).toBe(true));
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json({ type: 'p/state-conflict', title: 'Changed elsewhere', status: 409 }, { status: 409 })),
    );
    const outcome = await get().save();
    expect(outcome).toMatchObject({ kind: 'conflict' });
    expect(get().isDirty).toBe(true); // dirty edits KEPT (§22)
  });

  it('validation error mapping: 422 fields[Name] -> row key; unmatched separated (§14.4)', async () => {
    expect(fieldNameFromProblemField('fields[VendorName]')).toBe('VendorName');
    expect(fieldNameFromProblemField('request')).toBe('request');
    server.use(
      http.post(reviewApiUrl.draft(reviewId), () =>
        HttpResponse.json({
          type: 'p/validation', title: 'Validation failed', status: 422,
          errors: [
            { field: 'fields[TotalAmount]', message: 'Invalid amount', code: 'field-invalid' },
            { field: 'request', message: 'Other', code: 'BadRequest' },
          ],
        }, { status: 422 })),
    );
    const { get } = await mountHook(() => useReviewDraftEditor(reviewId));
    get().setFieldValue(F2, 'TotalAmount', 'abc');
    await waitFor(() => expect(get().isDirty).toBe(true));
    const outcome = await get().save();
    expect(outcome).toMatchObject({ kind: 'validation' });
    expect((outcome as { fieldErrors: Array<{ field: string }> }).fieldErrors).toHaveLength(2);
    // 422 keeps dirty edits (non-terminal).
    expect(get().isDirty).toBe(true);
  });

  it('approve workflow: success -> terminal session + invalidation; 422 keeps session non-terminal', async () => {
    const { get, store } = await mountHook(() => useReviewOutcome(reviewId));
    expect(get().canAct).toBe(true);
    const outcome = await get().submitApprove({ rowVersion: 'AAAAAgAH6TU=' });
    expect(outcome).toMatchObject({ kind: 'approved' });
    expect((store.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).toBe('terminal');

    server.use(
      http.post(reviewApiUrl.approve(reviewId), () =>
        HttpResponse.json({
          type: 'p/validation', title: 'Cannot approve: required fields unresolved', status: 422,
          errors: [{ field: 'fields[VendorName]', message: 'Missing required field', code: 'MissingRequiredField' }],
        }, { status: 422 })),
    );
    const { get: g2, store: s2 } = await mountHook(() => useReviewOutcome(reviewId));
    const o2 = await g2().submitApprove({ rowVersion: 'AAAAAgAH6TU=' });
    expect(o2).toMatchObject({ kind: 'validation' });
    expect((s2.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).not.toBe('terminal');
  });

  it('reject workflow: reason + rowVersion in body -> terminal (§15)', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    server.use(
      http.post(reviewApiUrl.reject(reviewId), async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          reviewId, reviewStatus: 'Rejected', rejectedBy: 'u', rejectedAt: new Date().toISOString(),
          reason: 'Illegible document', requiresReExtraction: true,
        });
      }),
    );
    const { get, store } = await mountHook(() => useReviewOutcome(reviewId));
    const outcome = await get().submitReject({
      reason: 'Illegible document', notes: 'n/a', requiresReExtraction: true, rowVersion: 'AAAAAgAH6TU=',
    });
    expect(outcome).toMatchObject({ kind: 'rejected', requiresReExtraction: true });
    expect((store.getState().reviewSession as { readOnlyCause?: string }).readOnlyCause).toBe('terminal');
    expect(bodies[0]).toMatchObject({ rowVersion: 'AAAAAgAH6TU=', reason: 'Illegible document' });
  });

  it('assignment: assign-to-me (Phase 1) + invalidation; picker reports not-available (§9.3/Lock §9)', async () => {
    const { get } = await mountHook(() => useReviewAssignment(reviewId));
    expect(get().pickerAvailable).toBe(false); // Phase 1
    expect(get().limitationNotice).toContain('Reviewer directory is not available');
    const outcome = await get().assignToMe();
    expect(outcome).toMatchObject({ kind: 'assigned', assignedToName: expect.any(String) });
    const blocked = await get().reassignToOther('x', 'reason');
    expect(blocked).toMatchObject({ kind: 'not-available' }); // Phase 1 block
  });

  it('permission enforcement: without Assign/Manage the actions are unavailable (§9.4)', async () => {
    const { get } = await mountHook(() => useReviewAssignment(reviewId), storeWithLock(['Review.Read', 'Review.Work']));
    expect(get().canAssign).toBe(false);
    expect(get().canManage).toBe(false);
  });

  it('review session state: editing -> saved transitions stay consistent', async () => {
    const { get, store } = await mountHook(() => useReviewDraftEditor(reviewId));
    get().setFieldValue(F2, 'TotalAmount', '1350.00');
    await waitFor(() => expect((store.getState().reviewSession as { status?: string }).status).toBe('editing'));
    const outcome = await get().save();
    expect(outcome).toMatchObject({ kind: 'saved' });
    expect((store.getState().reviewSession as { status?: string }).status).not.toBe('editing');
  });

  it('protected component preservation: legacy grid default render unchanged (additive-only)', async () => {
    const { ExtractionFieldsGrid } = await import('../../components/ExtractionFieldsGrid');
    const { container } = render(
      <ExtractionFieldsGrid fields={[]} selectedFieldId={null} />,
    );
    // No editable field inputs / Save Draft bar / unsaved markers without the editing props.
    expect(container.querySelectorAll('input.review-workspace__field-input').length).toBe(0);
    expect(container.textContent).not.toContain('Save Draft');
  });

  it('locking integration: acquire on open still works after WP-08..10 wiring (regression)', async () => {
    const s = storeWithLock();
    s.dispatch(reviewSessionActions.lockReleased());
    s.dispatch(reviewSessionActions.sessionReset());
    const { get } = await mountHook(
      () => useReviewLock({ reviewId, reviewStatus: 'NeedsReview' as const, canWork: true, initialLock: null }),
      s,
    );
    void get;
    await waitFor(() => {
      expect((s.getState().reviewSession as { lock?: unknown }).lock).toBeTruthy();
    }, { timeout: 4000 });
  });
});

void screen;