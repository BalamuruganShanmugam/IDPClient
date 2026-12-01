import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { SectionGuard } from './SectionGuard';

function renderAt(role: string | null, roles?: string[]) {
  const store = configureStore({ reducer: { auth: authSlice } });
  if (role) store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'U', email: 'u@x.com', role, roles, tenantId: 't', tenantName: 'T' }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/integrations']}>
        <Routes>
          <Route element={<SectionGuard section="integrations" />}>
            <Route path="/integrations" element={<p>Integrations content</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('SectionGuard', () => {
  it('renders the section for an allowed role', () => {
    renderAt('SchemaDesigner');
    expect(screen.getByText('Integrations content')).toBeInTheDocument();
  });

  it('shows Unauthorized for a role without access', () => {
    renderAt('ManualReviewOperator');
    expect(screen.getByRole('heading', { name: 'Unauthorized' })).toBeInTheDocument();
    expect(screen.queryByText('Integrations content')).toBeNull();
  });

  it('uses all server roles, not only the primary role', () => {
    renderAt('ManualReviewOperator', ['ManualReviewOperator', 'SchemaDesigner']);
    expect(screen.getByText('Integrations content')).toBeInTheDocument();
  });

  // Sign-in itself is enforced by ProtectedRoute around the shell; the section guard only checks roles.
  it('leaves an anonymous visitor to ProtectedRoute', () => {
    renderAt(null);
    expect(screen.getByText('Integrations content')).toBeInTheDocument();
  });
});
