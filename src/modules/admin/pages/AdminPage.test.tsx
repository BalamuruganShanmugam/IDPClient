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
vi.mock('../ai/AiSettingsPanel', () => ({ AiSettingsPanel: () => <p>ai panel</p> }));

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
  it('a Tenant Administrator can use Users, Roles, Audit and Schemas', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Users', 'Roles', 'Audit', 'Schemas']);
    expect(screen.getByText('users panel')).toBeInTheDocument();
  });

  it('a Schema Designer sees only the Schemas tab and it opens first', () => {
    renderAdmin(['SchemaDesigner'], ['Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Schemas']);
    expect(screen.getByRole('heading', { name: 'Schema Catalog' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Users' })).toBeNull();
    expect(screen.queryByText('users panel')).toBeNull();
  });

  it('switches to the Roles and Audit tabs', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read']);
    fireEvent.click(screen.getByRole('tab', { name: 'Roles' }));
    expect(screen.getByText('Manage users and roles')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Audit' }));
    expect(screen.getByText('audit panel')).toBeInTheDocument();
  });

  it('several roles add up: Schema Designer plus Tenant Administrator shows every tab', () => {
    renderAdmin(['SchemaDesigner', 'TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Users', 'Roles', 'Audit', 'Schemas']);
  });

  it('Admin.Ai.Manage adds the AI tab after Audit', () => {
    renderAdmin(['TenantAdmin'], ['Admin.Users.Manage', 'Admin.Audit.Read', 'Admin.Ai.Manage', 'Schema.Manage', 'Schema.Read']);
    expect(tabs()).toEqual(['Users', 'Roles', 'Audit', 'AI', 'Schemas']);
    fireEvent.click(screen.getByRole('tab', { name: 'AI' }));
    expect(screen.getByText('ai panel')).toBeInTheDocument();
  });

  it('a user without administration access sees no tabs and a message', () => {
    renderAdmin(['ManualReviewOperator'], ['Review.Read', 'Review.Work']);
    expect(screen.queryAllByRole('tab')).toEqual([]);
    expect(screen.getByText('You do not have access to any administration section.')).toBeInTheDocument();
  });
});
