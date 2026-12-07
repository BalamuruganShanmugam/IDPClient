import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withTestRole } from '@/app/access/testRoleSwitch';
import authReducer, { setAuthenticatedUser } from '@/store/authSlice';
import tenantReducer from '@/store/tenantSlice';
import { notifyUnauthorized, requestSessionRefresh } from '@/services/sessionExpiry';
import { reportUnauthorized } from '@/services/httpBase';
import { SESSION_REFRESH_INTERVAL_MS, SessionExpiryBridge } from './SessionExpiryBridge';

const user = { userId: 'u', userName: 'n', email: 'a@b.c', role: 'TenantAdmin', tenantId: 't', tenantName: 'T' };

function setup(authenticated: boolean) {
  const store = configureStore({ reducer: { auth: authReducer, tenant: tenantReducer } });
  if (authenticated) store.dispatch(setAuthenticatedUser(user));
  window.sessionStorage.setItem('bold-idp.mock-session', '{}');
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/documents']}>
        <SessionExpiryBridge />
        <Routes>
          <Route path="/documents" element={<p>documents page</p>} />
          <Route path="/session-expired" element={<p>session expired page</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

describe('SessionExpiryBridge', () => {
  it('clears the session and shows Session Expired on a 401 (parallel 401s act once)', () => {
    const store = setup(true);
    act(() => { notifyUnauthorized('/api/v1/documents'); notifyUnauthorized('/api/v1/reviews'); });
    expect(screen.getByText('session expired page')).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('anonymous');
    expect(window.sessionStorage.getItem('bold-idp.mock-session')).toBeNull();
  });
  it('keeps an active test role when the session is re-read, and refreshes the signed-in roles behind it', async () => {
    const store = configureStore({ reducer: { auth: authReducer, tenant: tenantReducer } });
    window.localStorage.setItem('bold-idp-auth-token', 'token');
    const fresh = { ...user, role: 'TenantAdmin', roles: ['TenantAdmin'], permissions: ['Admin.Users.Manage'] };
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ user: fresh, tenant: { tenantId: 't', tenantName: 'T' } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    store.dispatch(setAuthenticatedUser(withTestRole(fresh, 'SchemaDesigner')));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/documents']}>
          <SessionExpiryBridge />
        </MemoryRouter>
      </Provider>,
    );
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(store.getState().auth.user?.roles).toEqual(['SchemaDesigner']);
    expect(store.getState().auth.user?.testRoleOriginal?.permissions).toEqual(['Admin.Users.Manage']);
    fetchSpy.mockRestore();
    window.localStorage.removeItem('bold-idp-auth-token');
  });

  describe('re-reads the session', () => {
    const fresh = { ...user, roles: ['ManualReviewOperator'], role: 'ManualReviewOperator', permissions: ['Review.Read'], permissionScopes: { 'Review.Read': { allSchemas: false, schemaIds: ['s1'] } } };
    function signedIn() {
      window.localStorage.setItem('bold-idp-auth-token', 'token');
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ user: fresh, tenant: { tenantId: 't', tenantName: 'T' } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      const store = setup(true);
      return { store, fetchSpy };
    }
    const settle = () => act(async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); });
    const sessionCalls = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter(([url]) => String(url).includes('/auth/session')).length;
    afterEach(() => {
      vi.restoreAllMocks();
      vi.useRealTimers();
      window.localStorage.removeItem('bold-idp-auth-token');
    });

    it('on sign-in and keeps permissions and scopes without signing out', async () => {
      const { store, fetchSpy } = signedIn();
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(1));
      await settle();
      expect(store.getState().auth.status).toBe('authenticated');
      expect(store.getState().auth.user?.permissions).toEqual(['Review.Read']);
      expect(store.getState().auth.user?.permissionScopes).toEqual(fresh.permissionScopes);
    });
    it('when the window regains focus', async () => {
      const { fetchSpy } = signedIn();
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(1));
      await settle();
      act(() => { window.dispatchEvent(new Event('focus')); });
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(2));
    });
    it('after a 403 and when asked (an admin saved their own user)', async () => {
      const { fetchSpy } = signedIn();
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(1));
      await settle();
      act(() => reportUnauthorized(403, '/api/v1/reviews'));
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(2));
      await settle();
      act(() => requestSessionRefresh());
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(3));
    });
    it('every 5 minutes while signed in', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      const { fetchSpy } = signedIn();
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(1));
      await settle();
      act(() => { vi.advanceTimersByTime(SESSION_REFRESH_INTERVAL_MS); });
      await waitFor(() => expect(sessionCalls(fetchSpy)).toBe(2));
    });
  });

  it('does nothing when nobody is signed in', () => {
    setup(false);
    act(() => notifyUnauthorized('/api/v1/documents'));
    expect(screen.getByText('documents page')).toBeInTheDocument();
  });
});
