# S-010-IMPL Client (bold-idp) — Part 1 of 5: Services and store

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Part 1 changes the HTTP layer and the session store: the bearer token is kept in localStorage, a 401 on a signed-in request clears the session, the sign-in / sign-out / session calls go to the real server, and two small services are added for invitations and password reset. The project may not compile until Part 3 is done; do not run `tsc` between parts.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/services/apiRoutes.ts` | EDIT | - |
| 2 | `src/services/httpBase.ts` | EDIT | - |
| 3 | `src/services/apiClient.ts` | EDIT | - |
| 4 | `src/services/document.service.ts` | EDIT | - |
| 5 | `src/services/auth.service.ts` | REPLACE | 157 |
| 6 | `src/services/invitation.service.ts` | CREATE | 29 |
| 7 | `src/services/passwordReset.service.ts` | CREATE | 30 |
| 8 | `src/store/authSlice.ts` | REPLACE | 55 |
| 9 | `src/shared/localization/en.ts` | EDIT | - |

---

### 1. EDIT `src/services/apiRoutes.ts`

Why: adds the user, invitation, password reset and audit routes.

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~ts
    resetPassword: `${API_VERSION_PREFIX}/auth/reset-password`,
~~~~

Replace it with:

~~~~ts
    resetPassword: `${API_VERSION_PREFIX}/auth/reset-password`,
    inspectInvitation: `${API_VERSION_PREFIX}/auth/invitations/inspect`,
    acceptInvitation: `${API_VERSION_PREFIX}/auth/invitations/accept`,
    inspectPasswordReset: `${API_VERSION_PREFIX}/auth/password-reset/inspect`,
~~~~

**Step 2.** Find this exact text:

~~~~ts
    health: `${API_VERSION_PREFIX}/admin/health`,
~~~~

Replace it with:

~~~~ts
    health: `${API_VERSION_PREFIX}/admin/health`,
    users: `${API_VERSION_PREFIX}/admin/users`,
    user: (userId: string) => `${API_VERSION_PREFIX}/admin/users/${userId}`,
    userAction: (userId: string, action: 'disable' | 'enable' | 'resend-invitation' | 'invitation-link' | 'reset-password' | 'password-reset-link') => `${API_VERSION_PREFIX}/admin/users/${userId}/${action}`,
    userSchemaOptions: `${API_VERSION_PREFIX}/admin/users/schema-options`,
    auditLogs: `${API_VERSION_PREFIX}/admin/audit-logs`,
~~~~

---

### 2. EDIT `src/services/httpBase.ts`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~ts

/** `Authorization` header entry for the stored token, or an empty object when there is none. */
~~~~

Replace it with:

~~~~ts

/** Save the bearer token returned by sign-in. */
export function writeAuthToken(token: string) {
  try {
    globalThis.localStorage?.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // Storage unavailable (private mode): the session lasts until the page is closed.
  }
}

/** Remove the bearer token (sign-out or an expired session). */
export function clearAuthToken() {
  try {
    globalThis.localStorage?.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Nothing stored.
  }
}

/** `Authorization` header entry for the stored token, or an empty object when there is none. */
~~~~

---

### 3. EDIT `src/services/apiClient.ts`

Why: sends `Authorization: Bearer <token>` when a token is stored. This is a protected file: change only the lines shown.

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~ts
import { reportUnauthorized } from './httpBase';
~~~~

Replace it with:

~~~~ts
import { authorizationHeader, reportUnauthorized } from './httpBase';
~~~~

**Step 2.** Find this exact text:

~~~~ts

async function toApiError(response: Response): Promise<ApiError> {
~~~~

Replace it with:

~~~~ts

/**
 * Short text for showing an error to a person: the server's own messages without repeats (a ProblemDetails body
 * often carries the same sentence in `detail` and in `errors[]`).
 */
export function errorText(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  if (error instanceof ApiError && error.fieldErrors.length > 0) {
    return Array.from(new Set(error.fieldErrors.map((e) => e.message))).join(' ');
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

async function toApiError(response: Response): Promise<ApiError> {
~~~~

**Step 3.** Find this exact text:

~~~~ts
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
~~~~

Replace it with:

~~~~ts
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...authorizationHeader(),
~~~~

**Step 4.** Find this exact text:

~~~~ts
        Accept: 'application/json',
        ...(init.headers ?? {}),
~~~~

Replace it with:

~~~~ts
        Accept: 'application/json',
        ...authorizationHeader(),
        ...(init.headers ?? {}),
~~~~

---

### 4. EDIT `src/services/document.service.ts`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~ts
import { API_ENDPOINTS, buildApiUrl } from './apiRoutes';
~~~~

Replace it with:

~~~~ts
import { API_ENDPOINTS, buildApiUrl } from './apiRoutes';
import { authorizationHeader } from './httpBase';
~~~~

**Step 2.** Find this exact text:

~~~~ts
    response = await fetch(buildDocumentDownloadUrl(documentId));
~~~~

Replace it with:

~~~~ts
    response = await fetch(buildDocumentDownloadUrl(documentId), { headers: authorizationHeader() });
~~~~

---

### 5. REPLACE `src/services/auth.service.ts`

Why: real sign-in, sign-out, session restore and refresh, with the token stored under `bold-idp-auth-token`.

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **157 lines**.

~~~~ts
import { delay } from './api.service';
import { ApiError, errorText, requestJson, isServerApiConfigured } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';
import { clearAuthToken, readAuthToken, writeAuthToken } from './httpBase';
import { mockTenant, mockUser } from './mockData';
import type { MockUser, RoleAssignment } from '@/store/authSlice';
import type { MockTenant } from '@/store/tenantSlice';

const SESSION_KEY = 'bold-idp.mock-session';

export type MockSession = {
  user: MockUser;
  tenant: MockTenant;
};

/** Server shapes (bold-idp-server AuthContracts). */
type SessionUserDto = {
  userId: string;
  userName: string;
  email: string;
  role: string;
  roles: string[];
  roleAssignments: RoleAssignment[];
  permissions: string[];
  tenantId: string;
  tenantName: string;
};
type TenantDto = { tenantId: string; tenantName: string };
type LoginResponseDto = { accessToken: string; expiresOn: string; user: SessionUserDto; tenant: TenantDto };
type SessionResponseDto = { user: SessionUserDto; tenant: TenantDto };

function toSession(user: SessionUserDto, tenant: TenantDto): MockSession {
  return {
    user: {
      userId: user.userId,
      userName: user.userName,
      email: user.email,
      role: user.role,
      roles: user.roles ?? [user.role],
      roleAssignments: user.roleAssignments ?? [],
      permissions: user.permissions ?? [],
      tenantId: user.tenantId,
      tenantName: user.tenantName,
    },
    tenant: { tenantId: tenant.tenantId, tenantName: tenant.tenantName },
  };
}

function saveSession(session: MockSession) {
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/**
 * Sign in with email and password. With the server configured this calls POST /auth/login, stores the bearer token
 * and the signed-in user. Without a server (offline demo) the mock credentials still work.
 * Throws an Error whose message is ready to show (the server answers "Email or password is incorrect.").
 */
export async function signIn(email: string, password: string): Promise<MockSession> {
  if (isServerApiConfigured()) {
    let response: LoginResponseDto;
    try {
      response = await requestJson<LoginResponseDto>(API_ENDPOINTS.auth.login, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.status === 401)) {
        throw new Error(errorText(error, 'Email or password is incorrect.'));
      }
      throw error instanceof Error && error.message === 'Failed to fetch'
        ? new Error('The server cannot be reached. Check that the Bold IDP service is running.')
        : error;
    }
    writeAuthToken(response.accessToken);
    const session = toSession(response.user, response.tenant);
    saveSession(session);
    return session;
  }

  const allowedEmails = new Set([mockUser.email.toLowerCase(), 'demo.user@bold-idp.local']);
  if (!allowedEmails.has(email.toLowerCase()) || password !== 'demo1234') {
    throw new Error('Email or password is incorrect.');
  }

  const session = { user: mockUser, tenant: mockTenant };
  saveSession(session);
  return delay(session);
}

/** Sign out: revoke the session on the server (best effort) and forget it locally. */
export async function signOut(): Promise<void> {
  try {
    if (isServerApiConfigured() && readAuthToken()) {
      await requestJson<void>(API_ENDPOINTS.auth.logout, { method: 'POST' });
    }
  } catch {
    // The token may already be expired or revoked; the local session is cleared either way.
  } finally {
    clearSession();
  }
}

/**
 * Re-read the signed-in user from the server (GET /auth/session), so role or permission changes made by an
 * administrator apply after a refresh. Returns null when there is nothing to refresh. A 401 is reported to the
 * session-expiry handler by the API client.
 */
export async function refreshSession(): Promise<MockSession | null> {
  if (!isServerApiConfigured() || !readAuthToken()) return null;
  const response = await requestJson<SessionResponseDto>(API_ENDPOINTS.auth.session);
  // The session may have ended while the request was in flight (sign-out or a 401 elsewhere): do not bring it back.
  if (!readAuthToken()) return null;
  const session = toSession(response.user, response.tenant);
  saveSession(session);
  return session;
}

/**
 * The session saved at sign-in, so a browser refresh does not sign the user out.
 * With the server configured a saved session counts only together with its bearer token.
 */
export function restoreSession(): MockSession | null {
  const raw = window.sessionStorage.getItem(SESSION_KEY);
  if (!raw) {
    return null;
  }

  if (isServerApiConfigured() && !readAuthToken()) {
    // A session left by the old mock sign-in (or one whose token was removed) is not a real sign-in.
    window.sessionStorage.removeItem(SESSION_KEY);
    return null;
  }

  try {
    const session = JSON.parse(raw) as MockSession;
    return {
      // Stored values win, as at login, so a server-provided user survives a refresh.
      user: { ...mockUser, ...(session.user ?? {}) },
      tenant: { ...mockTenant, ...(session.tenant ?? {}) },
    };
  } catch {
    return null;
  }
}

/** Forget the session and its bearer token. */
export function clearSession() {
  window.sessionStorage.removeItem(SESSION_KEY);
  clearAuthToken();
}

/** @deprecated Use {@link signIn}. Kept for existing callers. */
export const loginWithMockCredentials = signIn;
/** @deprecated Use {@link restoreSession}. */
export const restoreMockSession = restoreSession;
/** @deprecated Use {@link clearSession}. */
export const clearMockSession = clearSession;
~~~~

---

### 6. CREATE `src/services/invitation.service.ts`

New file. Write the content below exactly, every line, nothing changed. Expected length: **29 lines**.

~~~~ts
import { requestJson } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';

/** "Valid", "Expired" or "Invalid". Name, email and expiry are null when Invalid. */
export type InvitationInfo = {
  status: 'Valid' | 'Expired' | 'Invalid';
  name: string | null;
  email: string | null;
  expiresOn: string | null;
};

/** What the invitation link is for, without using it. Never throws for a bad token (status "Invalid"). */
export function inspectInvitation(token: string): Promise<InvitationInfo> {
  return requestJson<InvitationInfo>(API_ENDPOINTS.auth.inspectInvitation, {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

/**
 * Set the password and accept the invitation. On a 400 the thrown ApiError carries field errors for
 * `token`, `password` and `confirmPassword`.
 */
export function acceptInvitation(token: string, password: string, confirmPassword: string): Promise<{ email: string }> {
  return requestJson<{ email: string }>(API_ENDPOINTS.auth.acceptInvitation, {
    method: 'POST',
    body: JSON.stringify({ token, password, confirmPassword }),
  });
}
~~~~

---

### 7. CREATE `src/services/passwordReset.service.ts`

New file. Write the content below exactly, every line, nothing changed. Expected length: **30 lines**.

~~~~ts
import { requestJson } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';

/** "Valid", "Expired" or "Invalid". Email and expiry are null when Invalid. */
export type PasswordResetInfo = {
  status: 'Valid' | 'Expired' | 'Invalid';
  email: string | null;
  expiresOn: string | null;
};

/**
 * "Forgot password?": asks the server to email a reset link. The server answers the same way whether or not the
 * email has an account, so the page always shows the same confirmation.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await requestJson<unknown>(API_ENDPOINTS.auth.forgotPassword, { method: 'POST', body: JSON.stringify({ email }) });
}

/** Whether a reset link can still be used, without using it. */
export function inspectPasswordReset(token: string): Promise<PasswordResetInfo> {
  return requestJson<PasswordResetInfo>(API_ENDPOINTS.auth.inspectPasswordReset, { method: 'POST', body: JSON.stringify({ token }) });
}

/** Set the new password. On a 400 the thrown ApiError carries field errors for token, password and confirmPassword. */
export function resetPassword(token: string, password: string, confirmPassword: string): Promise<{ email: string }> {
  return requestJson<{ email: string }>(API_ENDPOINTS.auth.resetPassword, {
    method: 'POST',
    body: JSON.stringify({ token, password, confirmPassword }),
  });
}
~~~~

---

### 8. REPLACE `src/store/authSlice.ts`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **55 lines**.

~~~~ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** One role of a signed-in user. Schema-scoped roles may be limited to some schemas. */
export type RoleAssignment = {
  role: string;
  allSchemas: boolean;
  schemaIds: string[];
};

export type MockUser = {
  userId: string;
  userName: string;
  email: string;
  /** Primary role (highest priority of the user's roles). */
  role: string;
  tenantId: string;
  tenantName: string;
  /**
   * S-004R (WP-CS004R-04): optional review permission strings (e.g. 'Review.Read').
   * Additive only — absent means no review permissions; legacy callers are unaffected.
   * With the built-in sign-in this is the full permission list from the server.
   */
  permissions?: string[];
  /** All roles of the user, from the server. Absent for mock/demo users (use `role`). */
  roles?: string[];
  roleAssignments?: RoleAssignment[];
};

type AuthState = {
  status: 'anonymous' | 'authenticated';
  user: MockUser | null;
};

const initialState: AuthState = {
  status: 'anonymous',
  user: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticatedUser(state, action: PayloadAction<MockUser>) {
      state.status = 'authenticated';
      state.user = action.payload;
    },
    clearAuthenticatedUser(state) {
      state.status = 'anonymous';
      state.user = null;
    },
  },
});

export const { setAuthenticatedUser, clearAuthenticatedUser } = authSlice.actions;
export default authSlice.reducer;
~~~~

---

### 9. EDIT `src/shared/localization/en.ts`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~ts
  loginSubtitle: 'Use mock credentials for the project scaffold.',
~~~~

Replace it with:

~~~~ts
  loginSubtitle: 'Sign in with your work email and password.',
~~~~

---

When every file above is done, continue with Part 2.
