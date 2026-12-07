// Shared base for the three HTTP clients (apiClient, reviewHttpClient, schemaHttpClient). It holds only what they used to
// copy from each other. Each client keeps its own public functions, error class and retry rules. Do not add a new client here.
import { notifyForbidden, notifyUnauthorized } from './sessionExpiry';

export const AUTH_TOKEN_KEY = 'bold-idp-auth-token';

/** The bearer token, or null when none is stored or storage is unavailable. */
export function readAuthToken(): string | null {
  try {
    return globalThis.localStorage?.getItem(AUTH_TOKEN_KEY) ?? null;
  } catch {
    return null;
  }
}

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
export function authorizationHeader(): { Authorization?: string } {
  const token = readAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Report a rejected session or permission. Call with the response status; only 401 and 403 are acted on. */
export function reportUnauthorized(status: number, path: string) {
  if (status === 401) notifyUnauthorized(path);
  if (status === 403) notifyForbidden(path);
}
