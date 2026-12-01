// Verification for fixes 1-3: refresh keeps the session, deep links survive it, protected routes still redirect.
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'bold-idp.mock-session';
const saved = { user: { userId: 'u', userName: 'Asha', email: 'asha@corp.com', role: 'Reviewer', tenantId: 't', tenantName: 'T' }, tenant: { tenantId: 't', tenantName: 'T' } };

// The store reads sessionStorage when its module loads, exactly as on a browser refresh.
async function freshApp(initialPath: string) {
  vi.resetModules();
  const { store } = await import('@/store');
  const { ProtectedRoute } = await import('@/app/guards/ProtectedRoute');
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/documents/:documentId/classification" element={<p>classification viewer</p>} />
            <Route path="/reviews/:reviewId/workspace" element={<p>review workspace</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

describe('browser refresh and protected routes', () => {
  // A real sign-in stores the bearer token next to the session; a session without it is not restored.
  beforeEach(() => { window.sessionStorage.clear(); window.localStorage.setItem('bold-idp-auth-token', 'test-token'); });

  it('refresh while signed in keeps the user on a deep link (classification)', async () => {
    window.sessionStorage.setItem(KEY, JSON.stringify(saved));
    const store = await freshApp('/documents/d1/classification');
    expect(screen.getByText('classification viewer')).toBeInTheDocument();
    expect(store.getState().auth.user?.email).toBe('asha@corp.com');
    expect(store.getState().tenant.activeTenant?.tenantId).toBe('t');
  });

  it('refresh in the middle of a review keeps the user in the workspace', async () => {
    window.sessionStorage.setItem(KEY, JSON.stringify(saved));
    await freshApp('/reviews/r1/workspace');
    expect(screen.getByText('review workspace')).toBeInTheDocument();
  });

  it('without a saved session a protected deep link still goes to login', async () => {
    const store = await freshApp('/reviews/r1/workspace');
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('anonymous');
  });

  it('after logout (session cleared) a refresh lands on login', async () => {
    window.sessionStorage.setItem(KEY, JSON.stringify(saved));
    window.sessionStorage.removeItem(KEY);
    await freshApp('/documents/d1/classification');
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
});
