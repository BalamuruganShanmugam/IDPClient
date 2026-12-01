import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import tenantSlice from '@/store/tenantSlice';

const getReviewQueue = vi.fn().mockResolvedValue({ data: { totalCount: 0 } });
vi.mock('@/features/review-workspace/api/reviewApi', () => ({ getReviewQueue: (...args: unknown[]) => getReviewQueue(...args) }));
const signOut = vi.fn().mockResolvedValue(undefined);
vi.mock('@/services/auth.service', () => ({ signOut: () => signOut() }));

import { Navigation } from './Navigation';

function renderNav(roles: string[], permissions: string[]) {
  const store = configureStore({ reducer: { auth: authSlice, tenant: tenantSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'Priya', email: 'priya@corp.com', role: roles[0], roles, permissions, tenantId: 't', tenantName: 'T' }));
  render(
    <Provider store={store}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<p>login page</p>} />
            <Route path="*" element={<Navigation />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
  return store;
}

const links = () => screen.getAllByRole('link').map((a) => a.textContent?.replace(/\d+$/, '').trim());

describe('Navigation by role and sign-out', () => {
  it('shows the signed-in user and roles, and no role switcher', () => {
    renderNav(['ManualReviewOperator'], ['Review.Read', 'Review.Work']);
    expect(screen.getByText('Priya')).toBeInTheDocument();
    expect(screen.getByText('Manual Review Operator')).toBeInTheDocument();
    expect(screen.queryByLabelText('Viewing as')).toBeNull();
  });

  it('a Manual Review Operator sees Home, Documents and Review only', () => {
    renderNav(['ManualReviewOperator'], ['Review.Read', 'Review.Work']);
    expect(links()).toEqual(['Home', 'Documents', 'Review']);
  });

  it('a Document Processor gets no Review or Monitor link and no review count calls', () => {
    getReviewQueue.mockClear();
    renderNav(['DocumentProcessor'], []);
    expect(links()).toEqual(['Home', 'Documents']); // S-011: Monitor is not for Document Processors
    expect(getReviewQueue).not.toHaveBeenCalled();
  });

  it('a Tenant Administrator sees every section', () => {
    renderNav(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Review.Read', 'Schema.Read']);
    expect(links()).toEqual(['Home', 'Documents', 'Review', 'Integrations', 'Monitor', 'Analytics', 'Administration']);
  });

  it('Sign out ends the session and goes to the login page', async () => {
    const store = renderNav(['TenantAdmin'], ['Admin.Users.Manage']);
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(screen.getByText('login page')).toBeInTheDocument());
    expect(signOut).toHaveBeenCalled();
    expect(store.getState().auth.status).toBe('anonymous');
  });
});
