import { delay } from './api.service';
import { ApiError, errorText, requestJson, isServerApiConfigured } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';
import { clearAuthToken, readAuthToken, writeAuthToken } from './httpBase';
import { mockTenant, mockUser } from './mockData';
import type { MockUser, PermissionScope, RoleAssignment } from '@/store/authSlice';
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
  permissionScopes?: Record<string, PermissionScope>;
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
      permissionScopes: user.permissionScopes ?? {},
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
