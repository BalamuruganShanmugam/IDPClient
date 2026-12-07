import { render, screen, waitFor, within } from '@testing-library/react';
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

/** Allowed sections are links; the others are removed from the menu. */
const enabled = () => screen.getAllByRole('link').map((a) => a.textContent?.replace(/\d+$/, '').trim());
const disabled = () => Array.from(document.querySelectorAll('nav [aria-disabled="true"]')).map((e) => e.textContent?.trim());
const openProfile = () => userEvent.click(screen.getByRole('button', { name: /Account menu/ }));

describe('Navigation by role and sign-out', () => {
  it('shows the avatar letter, the name and only the highest role', () => {
    renderNav(['ManualReviewOperator', 'TenantAdmin', 'SchemaDesigner'], ['Admin.Users.Manage', 'Review.Read', 'Schema.Read']);
    const who = screen.getByLabelText('Signed-in user');
    expect(within(who).getByText('P')).toHaveClass('who-avatar');
    expect(within(who).getByText('Priya')).toBeInTheDocument();
    expect(within(who).getByText('Tenant Administrator')).toBeInTheDocument();
    expect(who).not.toHaveTextContent('Schema Designer');
    expect(who).not.toHaveTextContent('Test role');
  });

  it('sections a role cannot use are removed from the menu', () => {
    renderNav(['ManualReviewOperator'], ['Review.Read', 'Review.Work']);
    expect(enabled()).toEqual(['Home', 'Documents', 'Review']);
    expect(disabled()).toEqual([]);
    expect(screen.queryByText('Monitor')).toBeNull();
  });

  it('a Schema Designer can use integrations, monitor, analytics and administration', () => {
    renderNav(['SchemaDesigner'], ['Analytics.Read', 'Integrations.Manage', 'Integrations.Read', 'Schema.Manage', 'Schema.Read']);
    expect(enabled()).toEqual(['Home', 'Documents', 'Integrations', 'Monitor', 'Analytics', 'Administration']);
    expect(disabled()).toEqual([]);
  });

  it('a Document Processor has no Monitor and loads no review counts', () => {
    getReviewQueue.mockClear();
    renderNav(['DocumentProcessor'], ['Documents.Classify', 'Documents.Upload']);
    expect(enabled()).toEqual(['Home', 'Documents']);
    expect(disabled()).toEqual([]);
    expect(getReviewQueue).not.toHaveBeenCalled();
  });

  it('a Tenant Administrator can use every section', () => {
    renderNav(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Analytics.Read', 'Integrations.Read', 'Review.Read', 'Schema.Read']);
    expect(enabled()).toEqual(['Home', 'Documents', 'Review', 'Integrations', 'Monitor', 'Analytics', 'Administration']);
    expect(disabled()).toEqual([]);
  });

  it('several roles add up: each section is enabled when any role allows it', () => {
    renderNav(['DocumentProcessor', 'SchemaDesigner'], ['Analytics.Read', 'Documents.Classify', 'Documents.Upload', 'Integrations.Read', 'Schema.Read', 'Schema.Manage']);
    expect(enabled()).toEqual(['Home', 'Documents', 'Integrations', 'Monitor', 'Analytics', 'Administration']);
  });

  it('Manual Review Operator + Processing Supervisor: each menu entry once', () => {
    renderNav(['ProcessingSupervisor', 'ManualReviewOperator'], ['Analytics.Read', 'Documents.Classify', 'Review.Assign', 'Review.Audit.Read', 'Review.Read', 'Review.Work']);
    expect(enabled()).toEqual(['Home', 'Documents', 'Review', 'Monitor', 'Analytics']);
  });

  it('role names alone grant nothing', () => {
    renderNav(['TenantAdmin'], []);
    expect(enabled()).toEqual(['Home', 'Documents']);
  });

  it('the account menu holds the testing role switch and Sign out', async () => {
    const store = renderNav(['TenantAdmin'], ['Admin.Users.Manage', 'Review.Read']);
    await openProfile();
    const menu = screen.getByRole('menu', { name: 'Account' });
    const select = within(menu).getByRole('combobox', { name: 'Switch role (testing)' });
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Signed-in roles', 'Tenant Administrator', 'Schema Designer', 'Document Processor', 'Manual Review Operator', 'Processing Supervisor',
    ]);
    await userEvent.selectOptions(select, 'ManualReviewOperator');
    expect(store.getState().auth.user?.roles).toEqual(['ManualReviewOperator']);
    expect(screen.getByLabelText('Signed-in user')).toHaveTextContent('Manual Review Operator');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Switch role (testing)' }), '');
    expect(store.getState().auth.user?.roles).toEqual(['TenantAdmin']);
  });

  it('Sign out ends the session and goes to the login page', async () => {
    const store = renderNav(['TenantAdmin'], ['Admin.Users.Manage']);
    await openProfile();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    await waitFor(() => expect(screen.getByText('login page')).toBeInTheDocument());
    expect(signOut).toHaveBeenCalled();
    expect(store.getState().auth.status).toBe('anonymous');
  });
});
