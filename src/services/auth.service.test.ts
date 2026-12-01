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
