import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { AdminPage } from './AdminPage';

vi.mock('@/features/schema-management', () => ({
  SchemaCatalogPage: () => <section aria-label="Schema Catalog"><h1>Schema Catalog</h1></section>,
}));
vi.mock('../users/UsersPanel', () => ({ UsersPanel: () => <p>users panel</p>, formatWhen: (v: string) => v }));
vi.mock('../users/AuditPanel', () => ({ AuditPanel: () => <p>audit panel</p> }));

function renderAdmin(roles: string[], permissions: string[]) {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u1', userName: 'John', email: 'john@bold-idp.local', role: roles[0], roles, permissions, tenantId: 't', tenantName: 'T' }));
  return render(
    <Provider store={store}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><AdminPage /></MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent);

describe('AdminPage', () => {
  it('shows Users, Roles, Audit and Schemas to a Tenant Administrator', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Users', 'Roles', 'Audit', 'Schemas']);
    expect(screen.getByText('users panel')).toBeInTheDocument();
  });

  it('shows only Schemas to a Schema Designer', () => {
    renderAdmin(['SchemaDesigner'], ['Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Schemas']);
    expect(screen.getByRole('heading', { name: 'Schema Catalog' })).toBeInTheDocument();
  });

  it('switches to the Roles and Audit tabs', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read']);
    fireEvent.click(screen.getByRole('tab', { name: 'Roles' }));
    expect(screen.getByText('Manage users and roles')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Audit' }));
    expect(screen.getByText('audit panel')).toBeInTheDocument();
  });

  it('shows no tabs to a user without administration access', () => {
    renderAdmin(['ManualReviewOperator'], ['Review.Read', 'Review.Work']);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.getByText('You do not have access to any administration section.')).toBeInTheDocument();
  });
});
