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
