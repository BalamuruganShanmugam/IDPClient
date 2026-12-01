// One end-to-end pass over the five approved areas, using the real store, ProtectedRoute, SessionExpiryBridge and
// the real review HTTP client against a mocked network (MSW): login -> refresh -> review refresh -> deep link ->
// protected route -> 401 session expiry.
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'bold-idp.mock-session';
const session = { user: { userId: 'u', userName: 'Asha', email: 'asha@corp.com', role: 'Reviewer', tenantId: 't', tenantName: 'T' }, tenant: { tenantId: 't', tenantName: 'T' } };

const server = setupServer(
  http.get(/\/api\/v1\/reviews\/r1\/workspace$/, () => HttpResponse.json({ title: 'Unauthorized', status: 401 }, { status: 401 })),
  // The bridge re-reads the signed-in user once per session start.
  http.get(/\/api\/v1\/auth\/session$/, () => HttpResponse.json({ user: { ...session.user, roles: ['Reviewer'], roleAssignments: [], permissions: ['Review.Read', 'Review.Work'] }, tenant: session.tenant })),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
// A real sign-in stores the bearer token next to the session; a session without it is not restored.
beforeEach(() => { window.sessionStorage.clear(); window.localStorage.setItem('bold-idp-auth-token', 'test-token'); });

// Mimics the app tree: the store is created from sessionStorage at load (a refresh), the bridge sits inside the router.
async function boot(path: string) {
  vi.resetModules();
  const { store } = await import('@/store');
  const { ProtectedRoute } = await import('@/app/guards/ProtectedRoute');
  const { SessionExpiryBridge } = await import('@/app/providers/SessionExpiryBridge');
  const { SessionExpiredPage } = await import('@/modules/authentication/pages/SessionExpiredPage');
  const { getReviewWorkspace } = await import('@/features/review-workspace/api/reviewApi');

  function Workspace() {
    const navigate = useNavigate();
    return (
      <div>
        <p>review workspace</p>
        <button type="button" onClick={() => { void getReviewWorkspace('r1').catch(() => undefined); }}>load workspace</button>
        <button type="button" onClick={() => navigate('/documents/d1/classification')}>go classification</button>
      </div>
    );
  }

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <SessionExpiryBridge />
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route path="/session-expired" element={<SessionExpiredPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/reviews/:reviewId/workspace" element={<Workspace />} />
            <Route path="/documents/:documentId/classification" element={<p>classification viewer</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

describe('session lifecycle, end to end', () => {
  it('login -> review refresh -> deep link -> expiry -> protected route blocked', async () => {
    // 1. Signed in (session saved by login). 2. Browser refresh on the review workspace: still signed in.
    window.sessionStorage.setItem(KEY, JSON.stringify(session));
    const store = await boot('/reviews/r1/workspace');
    expect(screen.getByText('review workspace')).toBeInTheDocument();
    expect(store.getState().auth.user?.userName).toBe('Asha');

    // 3. In-app deep-link navigation keeps working while signed in.
    await act(async () => { screen.getByText('go classification').click(); });
    expect(screen.getByText('classification viewer')).toBeInTheDocument();

    // 4. Back to the workspace by refresh; the server now answers 401 (token expired).
    window.sessionStorage.setItem(KEY, JSON.stringify(session));
    window.localStorage.setItem('bold-idp-auth-token', 'test-token');
    cleanupAndReboot: {
      document.body.innerHTML = '';
    }
    const store2 = await boot('/reviews/r1/workspace');
    await act(async () => { screen.getByText('load workspace').click(); });

    // 5. Session-expiry flow: session cleared in memory and in storage, user lands on Session Expired.
    await waitFor(() => expect(screen.getByText('Session expired')).toBeInTheDocument());
    expect(store2.getState().auth.status).toBe('anonymous');
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
    expect(window.localStorage.getItem('bold-idp-auth-token')).toBeNull();

    // 6. After expiry a refresh on the same protected deep link goes to login, not back into the review.
    document.body.innerHTML = '';
    await boot('/reviews/r1/workspace');
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
});
