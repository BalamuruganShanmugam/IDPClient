// WP-CS004R-01..04 cross-package integration validation (Feature Validation).
// Verifies the four completed packages compose: API layer + compat layer + permissions + shared state.
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { vi } from 'vitest';
import { reviewSessionActions, reviewSessionReducer } from '../../store/reviewSessionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';

const server = setupServer(...reviewApiHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

beforeEach(() => {
  globalThis.localStorage?.clear?.();
});

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

describe('cross-package integration: S-004R WP-01..04', () => {
  it('API layer + compat layer: workspace fields map to fieldId-keyed selection state', async () => {
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const { getReviewWorkspace } = await import('../../api/reviewApi');
    const { findFieldById, toSelectedFieldState } = await import('../../mappers/fieldIdentity');

    const res = await getReviewWorkspace(reviewId);
    const first = res.data.fields[0];
    // Real fieldId preferred: the id used for lookup IS the DTO's fieldId.
    const found = findFieldById(res.data.fields, first.fieldId);
    expect(found).toBe(first);
    const state = toSelectedFieldState(first);
    expect(state.fieldId).toBe(first.fieldId);
    expect(state.pageNumber).toBe(first.pageNumber);
  });

  it('Permissions gate the same actions the API layer exposes (deny by default)', async () => {
    const { hasPermission } = await import('../../permissions/reviewPermissions');
    // No authenticated permissions -> nothing granted, even with a valid token.
    globalThis.localStorage?.setItem?.('bold-idp-auth-token', 'tok');
    const { getReviewQueue } = await import('../../api/reviewApi');
    // API still callable (server enforces); client-side gating is separate.
    await expect(getReviewQueue()).resolves.toBeTruthy();
    expect(hasPermission(undefined, 'Review.Read')).toBe(false);
    expect(hasPermission([], 'Review.Read')).toBe(false);
    expect(hasPermission(['Review.Read'], 'Review.Read')).toBe(true);
  });

  it('Shared state: reviewSession slice stays isolated from reviewWorkspaceSelection', () => {
    const s = configureStore({ reducer: { reviewSession: reviewSessionReducer } });
    s.dispatch(reviewSessionActions.sessionStarted({ reviewId: 'r1', rowVersion: 'v1' }));
    const st = s.getState().reviewSession as { reviewId: string; dirtyFields: string[]; lock: unknown };
    expect(st.reviewId).toBe('r1');
    expect(st.dirtyFields).toEqual([]);
    expect(st.lock).toBeNull();
    // Selection slice is NOT part of the session state — separate slice by design (D09).
    expect('selectedField' in st).toBe(false);
  });

  it('Error handling: ProblemDetails -> ReviewApiError -> permission message chain', async () => {
    const { http, HttpResponse } = await import('msw');
    server.use(
      http.get(reviewApiUrl.workspace(reviewId), () =>
        HttpResponse.json({ type: 'https://api.boldidp.com/problems/forbidden', title: 'Forbidden', status: 403 }, { status: 403 }),
      ),
    );
    const { getReviewWorkspace } = await import('../../api/reviewApi');
    const { toPermissionMessage } = await import('../../permissions/permissionErrors');
    const { ReviewApiError } = await import('../../api/reviewHttpClient');

    try {
      await getReviewWorkspace(reviewId);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ReviewApiError);
      expect(toPermissionMessage(e, 'openWorkspace')).toBe('You do not have permission to open this review.');
    }
  });

  it('Viewer preservation: DocumentViewerPanel legacy defaults unchanged by documentUrl option', async () => {
    // A1 is opt-in: no documentUrl -> the legacy /content gate still applies, /file still used.
    const { loadDocument } = await import('../../services/DocumentViewerService');
    const fetchMock = vi.fn(async () => new Response('%PDF', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await loadDocument('DOC1');
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/v1/documents/DOC1/file'), expect.anything());
    vi.unstubAllGlobals();
  });
});