# S-010-IMPL Client (bold-idp) — Part 5 of 5: Tests

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Part 5 updates the existing tests that depended on the old mock sign-in and adds the new tests.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/services/apiClient.test.ts` | EDIT | - |
| 2 | `src/services/auth.service.test.ts` | REPLACE | 112 |
| 3 | `src/app/routing/refreshAndGuards.verification.test.tsx` | EDIT | - |
| 4 | `src/app/routing/sessionLifecycle.verification.test.tsx` | REPLACE | 95 |
| 5 | `src/modules/authentication/pages/LoginPage.feedback.test.tsx` | REPLACE | 36 |
| 6 | `src/modules/admin/pages/AdminPage.test.tsx` | REPLACE | 56 |
| 7 | `src/app/access/roleAccess.test.ts` | CREATE | 47 |
| 8 | `src/shared/components/Navigation.access.test.tsx` | CREATE | 70 |
| 9 | `src/modules/authentication/pages/AcceptInvitationPage.test.tsx` | CREATE | 77 |
| 10 | `src/modules/authentication/pages/PasswordReset.test.tsx` | CREATE | 99 |
| 11 | `src/modules/admin/users/UsersPanel.test.tsx` | CREATE | 186 |

---

### 1. EDIT `src/services/apiClient.test.ts`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~ts
    await expect(requestJson('/x')).rejects.toThrow('Request timed out');
  });
});
~~~~

Replace it with:

~~~~ts
    await expect(requestJson('/x')).rejects.toThrow('Request timed out');
  });
});

describe('bearer token', () => {
  afterEach(() => window.localStorage.clear());

  it('sends the stored token on every JSON request', async () => {
    window.localStorage.setItem('bold-idp-auth-token', 'tok-1');
    const spy = respond(200, { ok: true });
    await requestJson('/x');
    const headers = spy.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok-1');
  });

  it('sends no Authorization header without a token', async () => {
    const spy = respond(200, { ok: true });
    await requestJson('/x');
    const headers = spy.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it('errorText shows each server message once', async () => {
    const { errorText } = await import('./apiClient');
    respond(409, { title: 'UserConflict', detail: 'You cannot disable or delete your own account.', errors: [{ field: '', message: 'You cannot disable or delete your own account.' }] });
    const error = await requestJson('/x').catch((e) => e);
    expect(errorText(error)).toBe('You cannot disable or delete your own account.');
  });
});
~~~~

---

### 2. REPLACE `src/services/auth.service.test.ts`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **112 lines**.

~~~~ts
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, refreshSession, restoreSession, signIn, signOut } from './auth.service';
import { readAuthToken } from './httpBase';

const KEY = 'bold-idp.mock-session';
const TOKEN_KEY = 'bold-idp-auth-token';
const seed = (email = 'john@bold-idp.local') => window.sessionStorage.setItem(KEY, JSON.stringify({ user: { email }, tenant: {} }));

const serverUser = {
  userId: 'u1', userName: 'John', email: 'john@bold-idp.local', role: 'TenantAdmin', roles: ['TenantAdmin'],
  roleAssignments: [{ role: 'TenantAdmin', allSchemas: true, schemaIds: [] }],
  permissions: ['Admin.Users.Manage', 'Review.Read'], tenantId: 't1', tenantName: 'Default tenant',
};
const seen: { auth?: string | null; logout: number } = { logout: 0 };

const server = setupServer(
  http.post(/\/api\/v1\/auth\/login$/, async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    if (body.password !== 'demo1234') return HttpResponse.json({ title: 'LoginFailed', status: 401, detail: 'Email or password is incorrect.' }, { status: 401 });
    return HttpResponse.json({ accessToken: 'tok-123', expiresOn: '2030-01-01T00:00:00Z', user: serverUser, tenant: { tenantId: 't1', tenantName: 'Default tenant' } });
  }),
  http.get(/\/api\/v1\/auth\/session$/, ({ request }) => {
    seen.auth = request.headers.get('Authorization');
    return HttpResponse.json({ user: { ...serverUser, userName: 'John Renamed' }, tenant: { tenantId: 't1', tenantName: 'Default tenant' } });
  }),
  http.post(/\/api\/v1\/auth\/logout$/, () => { seen.logout += 1; return new HttpResponse(null, { status: 204 }); }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('session persistence (survives a browser refresh)', () => {
  beforeEach(() => { window.sessionStorage.clear(); window.localStorage.clear(); });

  it('restores the user saved at sign-in when the token is present', () => {
    seed();
    window.localStorage.setItem(TOKEN_KEY, 'tok');
    expect(restoreSession()?.user.email).toBe('john@bold-idp.local');
  });

  it('does not restore a session without its token (old mock sign-in) and removes it', () => {
    seed();
    expect(restoreSession()).toBeNull();
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });

  it('restores nothing after sign-out or with corrupt data', () => {
    seed();
    window.localStorage.setItem(TOKEN_KEY, 'tok');
    clearSession();
    expect(restoreSession()).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
    window.localStorage.setItem(TOKEN_KEY, 'tok');
    window.sessionStorage.setItem(KEY, '{bad');
    expect(restoreSession()).toBeNull();
  });

  it('lets stored values win over the mock defaults', () => {
    window.localStorage.setItem(TOKEN_KEY, 'tok');
    window.sessionStorage.setItem(KEY, JSON.stringify({ user: { email: 'real@corp.com' }, tenant: {} }));
    expect(restoreSession()?.user.email).toBe('real@corp.com');
  });
});

describe('built-in sign-in against the server', () => {
  beforeEach(() => { window.sessionStorage.clear(); window.localStorage.clear(); seen.auth = undefined; seen.logout = 0; });

  it('stores the token and the server user (roles and permissions) on success', async () => {
    const session = await signIn('john@bold-idp.local', 'demo1234');
    expect(readAuthToken()).toBe('tok-123');
    expect(session.user.roles).toEqual(['TenantAdmin']);
    expect(session.user.permissions).toContain('Admin.Users.Manage');
    expect(session.tenant.tenantName).toBe('Default tenant');
    expect(restoreSession()?.user.userName).toBe('John');
  });

  it('shows the server message on wrong credentials and stores nothing', async () => {
    await expect(signIn('john@bold-idp.local', 'wrong')).rejects.toThrow('Email or password is incorrect.');
    expect(readAuthToken()).toBeNull();
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });

  it('refreshSession sends the bearer token and updates the saved user', async () => {
    await signIn('john@bold-idp.local', 'demo1234');
    const refreshed = await refreshSession();
    expect(seen.auth).toBe('Bearer tok-123');
    expect(refreshed?.user.userName).toBe('John Renamed');
    expect(restoreSession()?.user.userName).toBe('John Renamed');
  });

  it('refreshSession does nothing without a token', async () => {
    expect(await refreshSession()).toBeNull();
    expect(seen.auth).toBeUndefined();
  });

  it('signOut revokes on the server and clears token and session', async () => {
    await signIn('john@bold-idp.local', 'demo1234');
    await signOut();
    expect(seen.logout).toBe(1);
    expect(readAuthToken()).toBeNull();
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });

  it('signOut still clears locally when the server call fails', async () => {
    await signIn('john@bold-idp.local', 'demo1234');
    server.use(http.post(/\/api\/v1\/auth\/logout$/, () => HttpResponse.json({}, { status: 500 })));
    await signOut();
    expect(readAuthToken()).toBeNull();
  });
});
~~~~

---

### 3. EDIT `src/app/routing/refreshAndGuards.verification.test.tsx`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~tsx
  beforeEach(() => window.sessionStorage.clear());
~~~~

Replace it with:

~~~~tsx
  // A real sign-in stores the bearer token next to the session; a session without it is not restored.
  beforeEach(() => { window.sessionStorage.clear(); window.localStorage.setItem('bold-idp-auth-token', 'test-token'); });
~~~~

---

### 4. REPLACE `src/app/routing/sessionLifecycle.verification.test.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **95 lines**.

~~~~tsx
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
~~~~

---

### 5. REPLACE `src/modules/authentication/pages/LoginPage.feedback.test.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **36 lines**.

~~~~tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';
import authReducer from '@/store/authSlice';
import tenantReducer from '@/store/tenantSlice';

vi.mock('@/services/auth.service', () => ({
  signIn: vi.fn().mockRejectedValue(new Error('Email or password is incorrect.')),
}));
vi.mock('@/app/providers/LocalizationProvider', () => ({
  useLocalization: () => ({ t: (key: string) => key, messages: new Proxy({}, { get: (_t, key) => String(key) }) }),
}));

import { LoginPage } from './LoginPage';

describe('login error feedback', () => {
  it('pre-fills the development administrator in dev builds', () => {
    const store = configureStore({ reducer: { auth: authReducer, tenant: tenantReducer } });
    render(<Provider store={store}><MemoryRouter><LoginPage /></MemoryRouter></Provider>);
    expect(screen.getByLabelText('Email')).toHaveValue('john@bold-idp.local');
    expect(screen.getByLabelText('Password')).toHaveValue('demo1234');
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
  });

  it('announces a failed sign-in as an alert', async () => {
    const store = configureStore({ reducer: { auth: authReducer, tenant: tenantReducer } });
    render(<Provider store={store}><MemoryRouter><LoginPage /></MemoryRouter></Provider>);
    await userEvent.clear(screen.getByLabelText('Password'));
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /./ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });
});
~~~~

---

### 6. REPLACE `src/modules/admin/pages/AdminPage.test.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **56 lines**.

~~~~tsx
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
~~~~

---

### 7. CREATE `src/app/access/roleAccess.test.ts`

New file. Write the content below exactly, every line, nothing changed. Expected length: **47 lines**.

~~~~ts
import { describe, expect, it } from 'vitest';
import { canAccess, roleLabel, rolesOf, type AccessUser, type AppSection } from './roleAccess';

const PERMS: Record<string, string[]> = {
  TenantAdmin: ['Admin.Audit.Read', 'Admin.Users.Manage', 'Review.Assign', 'Review.Audit.Read', 'Review.ForceUnlock', 'Review.Manage', 'Review.Read', 'Review.Work', 'Schema.Manage', 'Schema.Read'],
  SchemaDesigner: ['Schema.Manage', 'Schema.Read'],
  DocumentProcessor: [],
  ManualReviewOperator: ['Review.Read', 'Review.Work'],
  ProcessingSupervisor: ['Review.Assign', 'Review.Audit.Read', 'Review.Read', 'Review.Work'],
};
const user = (...roles: string[]): AccessUser => ({ role: roles[0], roles, permissions: Array.from(new Set(roles.flatMap((r) => PERMS[r]))) });
const sections: AppSection[] = ['documents', 'review', 'integrations', 'monitor', 'analytics', 'admin', 'adminUsers', 'adminAudit', 'adminSchemas'];
const visible = (u: AccessUser) => sections.filter((s) => canAccess(u, s));

describe('role access', () => {
  it('Tenant Administrator sees everything', () => {
    expect(visible(user('TenantAdmin'))).toEqual(sections);
  });
  it('Schema Designer: documents, integrations, monitor, analytics, schemas', () => {
    expect(visible(user('SchemaDesigner'))).toEqual(['documents', 'integrations', 'monitor', 'analytics', 'admin', 'adminSchemas']);
  });
  it('Document Processor: documents and monitor only', () => {
    expect(visible(user('DocumentProcessor'))).toEqual(['documents', 'monitor']);
  });
  it('Manual Review Operator: documents and review only', () => {
    expect(visible(user('ManualReviewOperator'))).toEqual(['documents', 'review']);
  });
  it('Processing Supervisor: documents, review, monitor, analytics', () => {
    expect(visible(user('ProcessingSupervisor'))).toEqual(['documents', 'review', 'monitor', 'analytics']);
  });
  it('several roles add up', () => {
    expect(visible(user('ManualReviewOperator', 'SchemaDesigner'))).toEqual(['documents', 'review', 'integrations', 'monitor', 'analytics', 'admin', 'adminSchemas']);
  });
  it('a mock user without a permission list falls back to the role', () => {
    expect(canAccess({ role: 'TenantAdmin' }, 'adminUsers')).toBe(true);
    expect(canAccess({ role: 'Reviewer' }, 'review')).toBe(true);
    expect(canAccess({ role: 'Reviewer' }, 'adminUsers')).toBe(false);
  });
  it('no user (outside the signed-in shell) sees everything', () => {
    expect(canAccess(null, 'admin')).toBe(true);
  });
  it('labels and role lists', () => {
    expect(roleLabel('ProcessingSupervisor')).toBe('Processing Supervisor');
    expect(rolesOf({ role: 'TenantAdmin' })).toEqual(['TenantAdmin']);
    expect(rolesOf({ role: 'X', roles: ['A', 'B'] })).toEqual(['A', 'B']);
  });
});
~~~~

---

### 8. CREATE `src/shared/components/Navigation.access.test.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **70 lines**.

~~~~tsx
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

  it('a Document Processor gets no Review link and no review count calls', () => {
    getReviewQueue.mockClear();
    renderNav(['DocumentProcessor'], []);
    expect(links()).toEqual(['Home', 'Documents', 'Monitor']);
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
~~~~

---

### 9. CREATE `src/modules/authentication/pages/AcceptInvitationPage.test.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **77 lines**.

~~~~tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AcceptInvitationPage } from './AcceptInvitationPage';

const server = setupServer(
  http.post(/\/api\/v1\/auth\/invitations\/inspect$/, async ({ request }) => {
    const { token } = (await request.json()) as { token: string };
    if (token === 'good') return HttpResponse.json({ status: 'Valid', name: 'Priya', email: 'priya@corp.com', expiresOn: '2026-12-09T10:00:00Z' });
    if (token === 'old') return HttpResponse.json({ status: 'Expired', name: 'Priya', email: 'priya@corp.com', expiresOn: '2026-11-01T10:00:00Z' });
    return HttpResponse.json({ status: 'Invalid', name: null, email: null, expiresOn: null });
  }),
  http.post(/\/api\/v1\/auth\/invitations\/accept$/, async ({ request }) => {
    const body = (await request.json()) as { password: string; confirmPassword: string };
    if (body.password !== body.confirmPassword) {
      return HttpResponse.json({ title: 'InvitationInvalid', status: 400, detail: 'Passwords do not match.', errors: [{ field: 'confirmPassword', message: 'Passwords do not match.' }] }, { status: 400 });
    }
    return HttpResponse.json({ email: 'priya@corp.com' });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function open(token?: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/accept-invitation${token ? `?token=${token}` : ''}`]}>
        <Routes>
          <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('accept invitation', () => {
  it('greets the invited user and sets the password', async () => {
    open('good');
    expect(await screen.findByText('priya@corp.com')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'Passw0rd1');
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByRole('heading', { name: 'Password set' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to sign in' }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('shows field errors from the server', async () => {
    open('good');
    await screen.findByText('priya@corp.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'other');
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
  });

  it('explains an expired link', async () => {
    open('old');
    expect(await screen.findByRole('heading', { name: 'Invitation expired' })).toBeInTheDocument();
  });

  it('explains an invalid or missing link', async () => {
    open('nope');
    expect(await screen.findByRole('heading', { name: 'Invitation link not valid' })).toBeInTheDocument();
  });

  it('a link without a token is not valid', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Invitation link not valid' })).toBeInTheDocument();
  });
});
~~~~

---

### 10. CREATE `src/modules/authentication/pages/PasswordReset.test.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **99 lines**.

~~~~tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';

let forgotBodies: unknown[] = [];
const server = setupServer(
  http.post(/\/api\/v1\/auth\/forgot-password$/, async ({ request }) => {
    forgotBodies.push(await request.json());
    return HttpResponse.json({ message: 'If an account exists for that email, a password reset link has been sent.' }, { status: 202 });
  }),
  http.post(/\/api\/v1\/auth\/password-reset\/inspect$/, async ({ request }) => {
    const { token } = (await request.json()) as { token: string };
    if (token === 'good') return HttpResponse.json({ status: 'Valid', email: 'ravi@corp.com', expiresOn: '2026-11-25T11:00:00Z' });
    if (token === 'old') return HttpResponse.json({ status: 'Expired', email: 'ravi@corp.com', expiresOn: '2026-11-25T08:00:00Z' });
    return HttpResponse.json({ status: 'Invalid', email: null, expiresOn: null });
  }),
  http.post(/\/api\/v1\/auth\/reset-password$/, async ({ request }) => {
    const body = (await request.json()) as { password: string; confirmPassword: string };
    if (body.password !== body.confirmPassword) {
      return HttpResponse.json({ title: 'PasswordResetInvalid', status: 400, detail: 'Passwords do not match.', errors: [{ field: 'confirmPassword', message: 'Passwords do not match.' }] }, { status: 400 });
    }
    return HttpResponse.json({ email: 'ravi@corp.com' });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => { forgotBodies = []; });

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('forgot password', () => {
  it('sends the request and shows the same confirmation for any email', async () => {
    open('/forgot-password');
    await userEvent.type(screen.getByLabelText('Email'), 'ravi@corp.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(forgotBodies).toEqual([{ email: 'ravi@corp.com' }]);
  });

  it('checks the email format before sending', async () => {
    open('/forgot-password');
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(forgotBodies).toEqual([]);
  });
});

describe('reset password', () => {
  it('sets the new password', async () => {
    open('/reset-password?token=good');
    expect(await screen.findByText('ravi@corp.com')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('New password'), 'Changed123');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'Changed123');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to sign in' }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('shows field errors from the server', async () => {
    open('/reset-password?token=good');
    await screen.findByText('ravi@corp.com');
    await userEvent.type(screen.getByLabelText('New password'), 'Changed123');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'other');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
  });

  it('explains an expired link and offers a new one', async () => {
    open('/reset-password?token=old');
    expect(await screen.findByRole('heading', { name: 'Reset link expired' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a new link' })).toBeInTheDocument();
  });

  it('explains an invalid or missing link', async () => {
    open('/reset-password?token=nope');
    expect(await screen.findByRole('heading', { name: 'Reset link not valid' })).toBeInTheDocument();
  });
});
~~~~

---

### 11. CREATE `src/modules/admin/users/UsersPanel.test.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **186 lines**.

~~~~tsx
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { UsersPanel } from './UsersPanel';
import type { AdminUser } from './userAdmin.service';

const john: AdminUser = {
  id: 'u-john', name: 'John', email: 'john@bold-idp.local', status: 'Active',
  roles: [{ role: 'TenantAdmin', allSchemas: true, schemaIds: [] }], invitationExpiresOn: null,
  createdOn: '2026-11-20T10:00:00Z', lastLoginOn: '2026-11-25T09:00:00Z', allowedActions: ['Edit', 'ResetPassword'],
};
const ravi: AdminUser = {
  id: 'u-ravi', name: 'Ravi', email: 'ravi@corp.com', status: 'Active',
  roles: [{ role: 'ManualReviewOperator', allSchemas: true, schemaIds: [] }], invitationExpiresOn: null,
  createdOn: '2026-11-20T10:00:00Z', lastLoginOn: '2026-11-24T09:00:00Z', allowedActions: ['Edit', 'ResetPassword', 'Disable', 'Delete'],
};
const priya: AdminUser = {
  id: 'u-priya', name: 'Priya', email: 'priya@corp.com', status: 'Invited',
  roles: [{ role: 'ProcessingSupervisor', allSchemas: false, schemaIds: ['pkg_invoice'] }], invitationExpiresOn: '2026-12-09T10:00:00Z',
  createdOn: '2026-11-25T10:00:00Z', lastLoginOn: null, allowedActions: ['Edit', 'ResendInvite', 'Delete'],
};

let users: AdminUser[];
let lastCreate: unknown;
let resendDelivery: string;
let resetDelivery: string;
const server = setupServer(
  http.get(/\/api\/v1\/admin\/users$/, () => HttpResponse.json(users)),
  http.get(/\/api\/v1\/admin\/users\/schema-options$/, () => HttpResponse.json([{ id: 'pkg_invoice', name: 'Invoice' }, { id: 'pkg_po', name: 'Purchase Order' }])),
  http.post(/\/api\/v1\/admin\/users$/, async ({ request }) => {
    lastCreate = await request.json();
    const body = lastCreate as { name: string; email: string; roles: AdminUser['roles'] };
    if (!body.name || !body.email) {
      return HttpResponse.json({ title: 'UserInvalid', status: 400, detail: 'Enter name and email on General tab', errors: [{ field: 'general', message: 'Enter name and email on General tab' }] }, { status: 400 });
    }
    const created: AdminUser = { ...priya, id: 'u-new', name: body.name, email: body.email, roles: body.roles };
    users = [...users, created];
    return HttpResponse.json({ ...created, invitationDelivery: 'Sent' }, { status: 201 });
  }),
  http.post(/\/api\/v1\/admin\/users\/u-priya\/resend-invitation$/, () => HttpResponse.json({ ...priya, invitationDelivery: resendDelivery })),
  http.post(/\/api\/v1\/admin\/users\/u-priya\/invitation-link$/, () => HttpResponse.json({ acceptUrl: 'http://localhost:5173/accept-invitation?token=abc', expiresOn: '2026-12-09T10:00:00Z' })),
  http.post(/\/api\/v1\/admin\/users\/u-ravi\/reset-password$/, () => HttpResponse.json({ delivery: resetDelivery, expiresOn: '2026-11-26T10:00:00Z' })),
  http.post(/\/api\/v1\/admin\/users\/u-ravi\/password-reset-link$/, () => HttpResponse.json({ acceptUrl: 'http://localhost:5173/reset-password?token=xyz', expiresOn: '2026-11-26T10:00:00Z' })),
  http.delete(/\/api\/v1\/admin\/users\/u-priya$/, () => { users = users.filter((u) => u.id !== 'u-priya'); return new HttpResponse(null, { status: 204 }); }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); vi.restoreAllMocks(); });
afterAll(() => server.close());
beforeEach(() => { users = [john, priya, ravi]; lastCreate = undefined; resendDelivery = 'Sent'; resetDelivery = 'Sent'; });

function renderPanel() {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u-john', userName: 'John', email: 'john@bold-idp.local', role: 'TenantAdmin', tenantId: 't', tenantName: 'T' }));
  return render(
    <Provider store={store}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <UsersPanel />
      </QueryClientProvider>
    </Provider>,
  );
}

const row = async (name: string) => (await screen.findByText(name)).closest('tr') as HTMLElement;

describe('Admin > Users', () => {
  it('lists users with roles, status and only the allowed actions', async () => {
    renderPanel();
    const johnRow = await row('John');
    expect(within(johnRow).getByText('(you)')).toBeInTheDocument();
    expect(within(johnRow).getByText('Tenant Administrator')).toBeInTheDocument();
    expect(within(johnRow).queryByRole('button', { name: 'Delete' })).toBeNull();

    const priyaRow = await row('Priya');
    expect(within(priyaRow).getByText('Processing Supervisor (1 schema)')).toBeInTheDocument();
    expect(within(priyaRow).getByText('Invited')).toBeInTheDocument();
    expect(within(priyaRow).getByRole('button', { name: 'Copy invite link' })).toBeInTheDocument();
    expect(within(priyaRow).queryByRole('button', { name: 'Disable' })).toBeNull();
  });

  it('invites a user with a schema-limited role', async () => {
    renderPanel();
    await screen.findByText('John');
    await userEvent.click(screen.getByRole('button', { name: 'Invite user' }));
    const dialog = screen.getByRole('dialog', { name: 'Invite user' });
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Marco');
    await userEvent.type(within(dialog).getByLabelText('Email'), 'marco@corp.com');
    await userEvent.click(within(dialog).getByLabelText('Manual Review Operator'));
    await userEvent.click(within(dialog).getByLabelText('Allow all current and future schemas for Manual Review Operator'));
    await userEvent.click(await within(dialog).findByLabelText('Purchase Order'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Invite' }));

    expect(await screen.findByText('The invitation email was sent to marco@corp.com.')).toBeInTheDocument();
    expect(lastCreate).toEqual({ name: 'Marco', email: 'marco@corp.com', roles: [{ role: 'ManualReviewOperator', allSchemas: false, schemaIds: ['pkg_po'] }] });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByText('Marco')).toBeInTheDocument();
  });

  it('shows the server validation message in the dialog', async () => {
    renderPanel();
    await screen.findByText('John');
    await userEvent.click(screen.getByRole('button', { name: 'Invite user' }));
    const dialog = screen.getByRole('dialog', { name: 'Invite user' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Invite' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Enter name and email on General tab');
  });

  it('resend says whether the email went out', async () => {
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Resend invite' }));
    expect(await screen.findByText('A new invitation email was sent to priya@corp.com. Older links no longer work.')).toBeInTheDocument();
  });

  it('resend explains a failed email and points to Copy invite link', async () => {
    resendDelivery = 'Failed';
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Resend invite' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('the email could not be sent. Use Copy invite link');
  });

  it('resend without a mail server points to Copy invite link', async () => {
    resendDelivery = 'NotConfigured';
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Resend invite' }));
    expect(await screen.findByText(/Email delivery is not set up, so use Copy invite link/)).toBeInTheDocument();
  });

  it('copies the invitation link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Copy invite link' }));
    expect(await screen.findByText(/Invitation link for priya@corp.com copied/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('http://localhost:5173/accept-invitation?token=abc');
  });

  it('shows the link to copy by hand when the clipboard is blocked', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Copy invite link' }));
    expect(await screen.findByLabelText('Link to send')).toHaveValue('http://localhost:5173/accept-invitation?token=abc');
  });

  it('active users get Reset password and Copy reset link; invited users do not', async () => {
    renderPanel();
    const raviRow = await row('Ravi');
    expect(within(raviRow).getByRole('button', { name: 'Reset password' })).toBeInTheDocument();
    expect(within(raviRow).getByRole('button', { name: 'Copy reset link' })).toBeInTheDocument();
    expect(within(await row('Priya')).queryByRole('button', { name: 'Reset password' })).toBeNull();
  });

  it('Reset password reports the email result', async () => {
    renderPanel();
    await userEvent.click(within(await row('Ravi')).getByRole('button', { name: 'Reset password' }));
    expect(await screen.findByText(/A password reset email was sent to ravi@corp.com/)).toBeInTheDocument();
  });

  it('Reset password without a mail server points to Copy reset link', async () => {
    resetDelivery = 'NotConfigured';
    renderPanel();
    await userEvent.click(within(await row('Ravi')).getByRole('button', { name: 'Reset password' }));
    expect(await screen.findByText(/email delivery is not set up. Use Copy reset link/)).toBeInTheDocument();
  });

  it('Copy reset link copies the link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPanel();
    await userEvent.click(within(await row('Ravi')).getByRole('button', { name: 'Copy reset link' }));
    expect(await screen.findByText(/Password reset link for ravi@corp.com copied/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('http://localhost:5173/reset-password?token=xyz');
  });

  it('deletes after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Priya was deleted.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('cell', { name: /^Priya$/ })).toBeNull());
  });
});
~~~~

---

When every file above is done, run the checks in `README.md` section 4.
