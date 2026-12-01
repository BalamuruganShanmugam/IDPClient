// Admin > Users and Admin > Audit API (bold-idp-server UsersController and AdminAuditLogsController).
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';

export type RoleAssignmentDto = { role: string; allSchemas: boolean; schemaIds: string[] };

export type UserAction = 'Edit' | 'Delete' | 'Disable' | 'Enable' | 'ResendInvite' | 'ResetPassword';

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  /** Invited, Expired, Accepted, Active or Disabled. */
  status: 'Invited' | 'Expired' | 'Accepted' | 'Active' | 'Disabled';
  roles: RoleAssignmentDto[];
  invitationExpiresOn: string | null;
  createdOn: string;
  lastLoginOn: string | null;
  allowedActions: UserAction[];
  /** Only on the answer to invite, resend or an email change: whether the invitation email went out. */
  invitationDelivery?: InvitationDelivery | null;
};

/** Sent = the mail server accepted it; NotConfigured = no mail server set up; Failed = the mail server refused or was unreachable. */
export type InvitationDelivery = 'Sent' | 'NotConfigured' | 'Failed';

/** What to tell the administrator after an invitation was created or re-sent. */
export function invitationNotice(email: string, delivery: InvitationDelivery | null | undefined, resent: boolean): { kind: 'ok' | 'error'; text: string } {
  const what = resent ? 'A new invitation' : 'The invitation';
  switch (delivery) {
    case 'Sent':
      return { kind: 'ok', text: `${what} email was sent to ${email}.${resent ? ' Older links no longer work.' : ''}` };
    case 'Failed':
      return { kind: 'error', text: `${what} for ${email} was created, but the email could not be sent. Use Copy invite link and send them the link, or ask your administrator to check the email settings.` };
    default:
      return { kind: 'ok', text: `${what} for ${email} was created. Email delivery is not set up, so use Copy invite link and send them the link.` };
  }
}

export type UserInput = { name: string; email: string; roles: RoleAssignmentDto[] };

export type SchemaOption = { id: string; name: string };

export type InvitationLink = { acceptUrl: string; expiresOn: string };

export type AuditEvent = {
  id: string;
  occurredOn: string;
  category: string;
  action: string;
  actorName: string;
  targetType: string;
  targetName: string;
  details: string | null;
};

export type AuditPage = { items: AuditEvent[]; page: number; pageSize: number; total: number };

export const AUDIT_CATEGORIES = ['User', 'Security', 'Schema', 'Permission'] as const;

export const userAdminKeys = {
  users: ['admin', 'users'] as const,
  schemaOptions: ['admin', 'users', 'schema-options'] as const,
  audit: (category: string, page: number) => ['admin', 'audit', category, page] as const,
};

export const listUsers = () => requestJson<AdminUser[]>(API_ENDPOINTS.admin.users);

export const listSchemaOptions = () => requestJson<SchemaOption[]>(API_ENDPOINTS.admin.userSchemaOptions);

export const createUser = (input: UserInput) =>
  requestJson<AdminUser>(API_ENDPOINTS.admin.users, { method: 'POST', body: JSON.stringify(input) });

export const updateUser = (id: string, input: UserInput) =>
  requestJson<AdminUser>(API_ENDPOINTS.admin.user(id), { method: 'PUT', body: JSON.stringify(input) });

export const disableUser = (id: string) => requestJson<AdminUser>(API_ENDPOINTS.admin.userAction(id, 'disable'), { method: 'POST' });

export const enableUser = (id: string) => requestJson<AdminUser>(API_ENDPOINTS.admin.userAction(id, 'enable'), { method: 'POST' });

export const resendInvitation = (id: string) =>
  requestJson<AdminUser>(API_ENDPOINTS.admin.userAction(id, 'resend-invitation'), { method: 'POST' });

export const createInvitationLink = (id: string) =>
  requestJson<InvitationLink>(API_ENDPOINTS.admin.userAction(id, 'invitation-link'), { method: 'POST' });

/** Admin "Reset password": emails the user a 24-hour reset link. */
export const sendPasswordReset = (id: string) =>
  requestJson<{ delivery: InvitationDelivery; expiresOn: string }>(API_ENDPOINTS.admin.userAction(id, 'reset-password'), { method: 'POST' });

/** Admin "Copy reset link": a new 24-hour reset link to pass on by hand. */
export const createPasswordResetLink = (id: string) =>
  requestJson<InvitationLink>(API_ENDPOINTS.admin.userAction(id, 'password-reset-link'), { method: 'POST' });

/** What to tell the administrator after "Reset password". */
export function passwordResetNotice(email: string, delivery: InvitationDelivery): { kind: 'ok' | 'error'; text: string } {
  switch (delivery) {
    case 'Sent':
      return { kind: 'ok', text: `A password reset email was sent to ${email}. The link works for 24 hours; their current password keeps working until they change it.` };
    case 'Failed':
      return { kind: 'error', text: `The password reset email to ${email} could not be sent. Use Copy reset link and send them the link.` };
    default:
      return { kind: 'ok', text: `A password reset link for ${email} was created, but email delivery is not set up. Use Copy reset link and send them the link.` };
  }
}

export const deleteUser = (id: string) => requestJson<void>(API_ENDPOINTS.admin.user(id), { method: 'DELETE' });

export function listAuditEvents(category: string, page: number, pageSize = 50) {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (category) query.set('category', category);
  return requestJson<AuditPage>(`${API_ENDPOINTS.admin.auditLogs}?${query.toString()}`);
}
