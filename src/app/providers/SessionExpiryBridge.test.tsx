import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';
import { withTestRole } from '@/app/access/testRoleSwitch';
import authReducer, { setAuthenticatedUser } from '@/store/authSlice';
import tenantReducer from '@/store/tenantSlice';
import { notifyUnauthorized } from '@/services/sessionExpiry';
import { SessionExpiryBridge } from './SessionExpiryBridge';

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

  it('does nothing when nobody is signed in', () => {
    setup(false);
    act(() => notifyUnauthorized('/api/v1/documents'));
    expect(screen.getByText('documents page')).toBeInTheDocument();
  });
});
