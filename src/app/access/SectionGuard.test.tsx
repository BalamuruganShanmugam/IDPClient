import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { SectionGuard } from './SectionGuard';

function renderAt(role: string | null, roles?: string[], permissions?: string[]) {
  const store = configureStore({ reducer: { auth: authSlice } });
  if (role) store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'U', email: 'u@x.com', role, roles, permissions, tenantId: 't', tenantName: 'T' }));
  render(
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
  return store;
}

function renderPath(path: string, permissions: string[]) {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'U', email: 'u@x.com', role: 'TenantAdmin', roles: ['TenantAdmin'], permissions, tenantId: 't', tenantName: 'T' }));
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<SectionGuard section="upload" />}><Route path="/documents/upload" element={<p>page</p>} /></Route>
          <Route element={<SectionGuard section="review" />}><Route path="/documents/:documentId/review" element={<p>page</p>} /></Route>
          <Route element={<SectionGuard section="classification" />}><Route path="/documents/:documentId/classification" element={<p>page</p>} /></Route>
          <Route element={<SectionGuard section="processing" />}><Route path="/processing/ocr" element={<p>page</p>} /></Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

describe('SectionGuard', () => {
  it.each([
    ['/documents/upload', 'Documents.Upload'],
    ['/documents/d1/review', 'Review.Read'],
    ['/documents/d1/classification', 'Documents.Classify'],
    ['/processing/ocr', 'Documents.Upload'],
  ])('%s needs %s; without it the page is Unauthorized and the user stays signed in', (path) => {
    const store = renderPath(path, ['Schema.Read']);
    expect(screen.getByRole('heading', { name: 'Unauthorized' })).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('authenticated');
  });

  it.each([
    ['/documents/upload', 'Documents.Upload'],
    ['/documents/d1/review', 'Review.Read'],
    ['/documents/d1/classification', 'Documents.Classify'],
    ['/processing/ocr', 'Documents.Upload'],
  ])('%s opens with %s', (path, permission) => {
    renderPath(path, [permission]);
    expect(screen.getByText('page')).toBeInTheDocument();
  });

  it('checks the permissions, not the role name', () => {
    renderAt('TenantAdmin', ['TenantAdmin'], []);
    expect(screen.getByRole('heading', { name: 'Unauthorized' })).toBeInTheDocument();
  });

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
