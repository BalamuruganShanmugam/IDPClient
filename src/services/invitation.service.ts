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
