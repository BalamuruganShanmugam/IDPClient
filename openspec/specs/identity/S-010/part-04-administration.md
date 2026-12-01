# S-010-IMPL Client (bold-idp) — Part 4 of 5: Administration

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Part 4 replaces the administration placeholder with the Users, Roles and Audit log panels.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/modules/admin/users/userAdmin.service.ts` | CREATE | 113 |
| 2 | `src/modules/admin/users/UserDialog.tsx` | CREATE | 162 |
| 3 | `src/modules/admin/users/UsersPanel.tsx` | CREATE | 204 |
| 4 | `src/modules/admin/users/RolesPanel.tsx` | CREATE | 48 |
| 5 | `src/modules/admin/users/AuditPanel.tsx` | CREATE | 72 |
| 6 | `src/modules/admin/pages/AdminPage.tsx` | REPLACE | 48 |

---

### 1. CREATE `src/modules/admin/users/userAdmin.service.ts`

New file. Write the content below exactly, every line, nothing changed. Expected length: **113 lines**.

~~~~ts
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
~~~~

---

### 2. CREATE `src/modules/admin/users/UserDialog.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **162 lines**.

~~~~tsx
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';
import { ApiError } from '@/services/apiClient';
import { ROLE_LABELS, ROLE_ORDER, SCHEMA_SCOPED_ROLES } from '@/app/access/roleAccess';
import {
  createUser,
  listSchemaOptions,
  updateUser,
  userAdminKeys,
  type AdminUser,
  type RoleAssignmentDto,
  type UserInput,
} from './userAdmin.service';

type Props = {
  /** The user to edit, or null to invite a new one. */
  user: AdminUser | null;
  onClose: () => void;
  onSaved: (user: AdminUser, created: boolean) => void;
};

type RoleState = Record<string, { selected: boolean; allSchemas: boolean; schemaIds: string[] }>;

function initialRoles(user: AdminUser | null): RoleState {
  const state: RoleState = {};
  for (const role of ROLE_ORDER) {
    const assignment = user?.roles.find((r) => r.role === role);
    state[role] = {
      selected: Boolean(assignment),
      allSchemas: assignment ? assignment.allSchemas : true,
      schemaIds: assignment ? [...assignment.schemaIds] : [],
    };
  }
  return state;
}

function errorsFrom(error: unknown): Record<string, string[]> {
  const byField: Record<string, string[]> = {};
  if (error instanceof ApiError && error.fieldErrors.length > 0) {
    for (const item of error.fieldErrors) (byField[item.field || 'general'] ??= []).push(item.message);
  } else if (error instanceof Error) {
    byField.general = [error.message];
  }
  return byField;
}

/** Invite a user or edit one: name, email (editable until the invitation is accepted) and roles with schema scope. */
export function UserDialog({ user, onClose, onSaved }: Props) {
  const editing = user !== null;
  const emailLocked = editing && !['Invited', 'Expired'].includes(user.status);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [roles, setRoles] = useState<RoleState>(() => initialRoles(user));

  const schemas = useQuery({ queryKey: userAdminKeys.schemaOptions, queryFn: listSchemaOptions, staleTime: 60_000 });

  const save = useMutation({
    mutationFn: (input: UserInput) => (editing ? updateUser(user.id, input) : createUser(input)),
    onSuccess: (saved) => onSaved(saved, !editing),
  });
  const errors = save.isError ? errorsFrom(save.error) : {};

  const setRole = (role: string, patch: Partial<RoleState[string]>) =>
    setRoles((current) => ({ ...current, [role]: { ...current[role], ...patch } }));

  const toggleSchema = (role: string, schemaId: string) => {
    const ids = roles[role].schemaIds;
    setRole(role, { schemaIds: ids.includes(schemaId) ? ids.filter((id) => id !== schemaId) : [...ids, schemaId] });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const assignments: RoleAssignmentDto[] = ROLE_ORDER.filter((role) => roles[role].selected).map((role) => {
      const scoped = SCHEMA_SCOPED_ROLES.has(role);
      return {
        role,
        allSchemas: scoped ? roles[role].allSchemas : true,
        schemaIds: scoped && !roles[role].allSchemas ? roles[role].schemaIds : [],
      };
    });
    save.mutate({ name: name.trim(), email: email.trim(), roles: assignments });
  };

  const fieldError = (field: string) =>
    errors[field]?.length ? <span className="error-text">{errors[field].join(' ')}</span> : null;

  return (
    <ModalShell label={editing ? 'Edit user' : 'Invite user'} width="620px" onClose={save.isPending ? undefined : onClose}>
      <form onSubmit={submit} noValidate>
        <h2 style={{ marginTop: 0 }}>{editing ? 'Edit user' : 'Invite user'}</h2>
        {!editing ? <p className="note">The user gets an email with a link to set their password. The link is valid for 14 days.</p> : null}

        {errors.general?.length ? <div className="error-text" role="alert" style={{ marginBottom: 12 }}>{errors.general.join(' ')}</div> : null}

        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} aria-invalid={Boolean(errors.name)} autoFocus />
            {fieldError('name')}
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={emailLocked} aria-invalid={Boolean(errors.email)} />
            {emailLocked ? <span className="note">Email can only be changed before the invitation is accepted.</span> : null}
            {fieldError('email')}
          </label>
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: '16px 0 0' }}>
          <legend style={{ fontWeight: 600, marginBottom: 8 }}>Roles</legend>
          {ROLE_ORDER.map((role) => {
            const state = roles[role];
            const scoped = SCHEMA_SCOPED_ROLES.has(role);
            return (
              <div key={role} className="card" style={{ padding: 10, marginBottom: 8 }}>
                <label className="tog">
                  <input type="checkbox" checked={state.selected} onChange={(e) => setRole(role, { selected: e.target.checked })} />
                  {' '}{ROLE_LABELS[role]}
                </label>
                {state.selected && scoped ? (
                  <div style={{ marginTop: 8, paddingLeft: 22 }}>
                    <label className="tog">
                      <input
                        type="checkbox"
                        checked={state.allSchemas}
                        onChange={(e) => setRole(role, { allSchemas: e.target.checked })}
                        aria-label={`Allow all current and future schemas for ${ROLE_LABELS[role]}`}
                      />
                      {' '}Allow all current and future schemas
                    </label>
                    {!state.allSchemas ? (
                      <div role="group" aria-label={`Schemas for ${ROLE_LABELS[role]}`} style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                        {schemas.isLoading ? <span className="note">Loading schemas...</span> : null}
                        {schemas.isError ? <span className="error-text">Schemas could not be loaded.</span> : null}
                        {(schemas.data ?? []).map((schema) => (
                          <label key={schema.id} className="tog">
                            <input type="checkbox" checked={state.schemaIds.includes(schema.id)} onChange={() => toggleSchema(role, schema.id)} />
                            {' '}{schema.name}
                          </label>
                        ))}
                        {schemas.data?.length === 0 ? <span className="note">No schemas yet.</span> : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
          {fieldError('roles')}
        </fieldset>

        <div className="bar" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn pri" disabled={save.isPending}>
            {save.isPending ? 'Saving...' : editing ? 'Save' : 'Invite'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
~~~~

---

### 3. CREATE `src/modules/admin/users/UsersPanel.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **204 lines**.

~~~~tsx
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { roleLabel } from '@/app/access/roleAccess';
import { errorText } from '@/services/apiClient';
import { useAppSelector } from '@/store/hooks';
import { UserDialog } from './UserDialog';
import {
  createInvitationLink,
  createPasswordResetLink,
  passwordResetNotice,
  sendPasswordReset,
  deleteUser,
  disableUser,
  enableUser,
  listUsers,
  invitationNotice,
  resendInvitation,
  userAdminKeys,
  type AdminUser,
} from './userAdmin.service';

const STATUS_PILL: Record<AdminUser['status'], string> = {
  Active: 'p-ok',
  Accepted: 'p-ok',
  Invited: 'p-warn',
  Expired: 'p-bad',
  Disabled: 'p-n',
};

type Notice = { kind: 'ok' | 'error'; text: string; link?: string };

type ActionKind = 'disable' | 'enable' | 'resend' | 'link' | 'reset' | 'reset-link' | 'delete';

export function formatWhen(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function rolesText(user: AdminUser) {
  return user.roles.map((r) => roleLabel(r.role) + (r.allSchemas ? '' : ` (${r.schemaIds.length} schema${r.schemaIds.length === 1 ? '' : 's'})`)).join(', ');
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Admin > Users: list, invite, edit, disable/enable, resend or copy the invitation link, delete. */
export function UsersPanel() {
  const queryClient = useQueryClient();
  const currentUserId = useAppSelector((state) => state.auth.user?.userId);
  const [dialogUser, setDialogUser] = useState<AdminUser | null | undefined>(undefined);
  const [notice, setNotice] = useState<Notice | null>(null);

  const users = useQuery({ queryKey: userAdminKeys.users, queryFn: listUsers });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const action = useMutation({
    mutationFn: async ({ user, kind }: { user: AdminUser; kind: ActionKind }): Promise<Notice> => {
      switch (kind) {
        case 'disable':
          await disableUser(user.id);
          return { kind: 'ok', text: `${user.name} is disabled and signed out.` };
        case 'enable':
          await enableUser(user.id);
          return { kind: 'ok', text: `${user.name} is enabled.` };
        case 'resend': {
          const resent = await resendInvitation(user.id);
          return invitationNotice(user.email, resent.invitationDelivery, true);
        }
        case 'link': {
          const link = await createInvitationLink(user.id);
          const copied = await copyText(link.acceptUrl);
          return {
            kind: 'ok',
            text: copied
              ? `Invitation link for ${user.email} copied. It expires on ${formatWhen(link.expiresOn)}. Older links no longer work.`
              : `Invitation link for ${user.email} (expires ${formatWhen(link.expiresOn)}). Copy it and send it to the user:`,
            link: copied ? undefined : link.acceptUrl,
          };
        }
        case 'reset': {
          const result = await sendPasswordReset(user.id);
          return passwordResetNotice(user.email, result.delivery);
        }
        case 'reset-link': {
          const link = await createPasswordResetLink(user.id);
          const copied = await copyText(link.acceptUrl);
          return {
            kind: 'ok',
            text: copied
              ? `Password reset link for ${user.email} copied. It expires on ${formatWhen(link.expiresOn)}.`
              : `Password reset link for ${user.email} (expires ${formatWhen(link.expiresOn)}). Copy it and send it to the user:`,
            link: copied ? undefined : link.acceptUrl,
          };
        }
        case 'delete':
          await deleteUser(user.id);
          return { kind: 'ok', text: `${user.name} was deleted.` };
        default:
          return { kind: 'error', text: 'Unknown action.' };
      }
    },
    onSuccess: (result) => { setNotice(result); void refresh(); },
    onError: (error) => setNotice({ kind: 'error', text: errorText(error, 'The action failed.') }),
  });

  const run = (user: AdminUser, kind: ActionKind) => {
    if (kind === 'delete' && !window.confirm(`Delete ${user.name}? They can no longer sign in. This cannot be undone.`)) return;
    if (kind === 'disable' && !window.confirm(`Disable ${user.name}? They are signed out and cannot sign in until enabled.`)) return;
    setNotice(null);
    action.mutate({ user, kind });
  };

  return (
    <>
      <div className="bar" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <span className="note">{users.data ? `${users.data.length} user${users.data.length === 1 ? '' : 's'}` : ''}</span>
        <button type="button" className="btn pri" onClick={() => { setNotice(null); setDialogUser(null); }}>Invite user</button>
      </div>

      {notice ? (
        <div className="card" role={notice.kind === 'error' ? 'alert' : 'status'} style={{ marginBottom: 8, borderColor: notice.kind === 'error' ? 'var(--bad)' : undefined }}>
          <span className={notice.kind === 'error' ? 'error-text' : undefined}>{notice.text}</span>
          {notice.link ? <input className="mono" readOnly value={notice.link} aria-label="Link to send" onFocus={(e) => e.currentTarget.select()} style={{ width: '100%', marginTop: 6 }} /> : null}
        </div>
      ) : null}

      {users.isLoading ? <p className="note">Loading users...</p> : null}
      {users.isError ? (
        <div className="card" role="alert">
          <span className="error-text">{errorText(users.error, 'Users could not be loaded.')}</span>{' '}
          <button type="button" className="btn sm" onClick={() => { void users.refetch(); }}>Retry</button>
        </div>
      ) : null}

      {users.data ? (
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Roles</th>
                <th>Status</th>
                <th>Last sign-in</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {users.data.map((user) => {
                const can = (a: AdminUser['allowedActions'][number]) => user.allowedActions.includes(a);
                const busy = action.isPending && action.variables?.user.id === user.id;
                return (
                  <tr key={user.id}>
                    <td><b>{user.name}</b>{user.id === currentUserId ? <span className="muted"> (you)</span> : null}</td>
                    <td>{user.email}</td>
                    <td>{rolesText(user)}</td>
                    <td>
                      <span className={`pill ${STATUS_PILL[user.status] ?? 'p-n'}`}>{user.status}</span>
                      {user.status === 'Invited' && user.invitationExpiresOn ? <div className="note">Expires {formatWhen(user.invitationExpiresOn)}</div> : null}
                    </td>
                    <td>{formatWhen(user.lastLoginOn)}</td>
                    <td>
                      <div className="bar" style={{ gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {can('Edit') ? <button type="button" className="btn sm" disabled={busy} onClick={() => { setNotice(null); setDialogUser(user); }}>Edit</button> : null}
                        {can('ResendInvite') ? <button type="button" className="btn sm" disabled={busy} onClick={() => run(user, 'resend')}>Resend invite</button> : null}
                        {can('ResendInvite') ? <button type="button" className="btn sm" disabled={busy} onClick={() => run(user, 'link')}>Copy invite link</button> : null}
                        {can('ResetPassword') ? <button type="button" className="btn sm" disabled={busy} onClick={() => run(user, 'reset')}>Reset password</button> : null}
                        {can('ResetPassword') ? <button type="button" className="btn sm" disabled={busy} onClick={() => run(user, 'reset-link')}>Copy reset link</button> : null}
                        {can('Disable') ? <button type="button" className="btn sm" disabled={busy} onClick={() => run(user, 'disable')}>Disable</button> : null}
                        {can('Enable') ? <button type="button" className="btn sm" disabled={busy} onClick={() => run(user, 'enable')}>Enable</button> : null}
                        {can('Delete') ? <button type="button" className="btn sm bad" disabled={busy} onClick={() => run(user, 'delete')}>Delete</button> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {dialogUser !== undefined ? (
        <UserDialog
          user={dialogUser}
          onClose={() => setDialogUser(undefined)}
          onSaved={(saved, created) => {
            setDialogUser(undefined);
            setNotice(created || saved.invitationDelivery
              ? invitationNotice(saved.email, saved.invitationDelivery, !created)
              : { kind: 'ok', text: `${saved.name} was saved.` });
            void refresh();
          }}
        />
      ) : null}
    </>
  );
}
~~~~

---

### 4. CREATE `src/modules/admin/users/RolesPanel.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **48 lines**.

~~~~tsx
import { ROLE_LABELS, ROLE_ORDER } from '@/app/access/roleAccess';

// Mirrors the server role → permission map (bold-idp-server RolePermissionMap). Read only.
const ROWS: Array<{ label: string; roles: string[] }> = [
  { label: 'Manage users and roles', roles: ['TenantAdmin'] },
  { label: 'View the admin audit log', roles: ['TenantAdmin'] },
  { label: 'Create, edit and publish schemas', roles: ['TenantAdmin', 'SchemaDesigner'] },
  { label: 'View schemas', roles: ['TenantAdmin', 'SchemaDesigner'] },
  { label: 'Integrations', roles: ['TenantAdmin', 'SchemaDesigner'] },
  { label: 'Upload and view documents', roles: ['TenantAdmin', 'SchemaDesigner', 'DocumentProcessor', 'ManualReviewOperator', 'ProcessingSupervisor'] },
  { label: 'Open the review queue and work reviews', roles: ['TenantAdmin', 'ManualReviewOperator', 'ProcessingSupervisor'] },
  { label: 'Assign reviews to others', roles: ['TenantAdmin', 'ProcessingSupervisor'] },
  { label: 'Read the review audit trail', roles: ['TenantAdmin', 'ProcessingSupervisor'] },
  { label: 'Override and force-unlock reviews', roles: ['TenantAdmin'] },
];

/** Admin > Roles: what each of the five fixed roles can do. */
export function RolesPanel() {
  return (
    <>
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>Permission</th>
              {ROLE_ORDER.map((role) => <th key={role}>{ROLE_LABELS[role]}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                {ROLE_ORDER.map((role) => {
                  const yes = row.roles.includes(role);
                  return <td key={role}><span className={`pill ${yes ? 'p-ok' : 'p-n'}`}>{yes ? 'Yes' : 'No'}</span></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        Roles are fixed. A user can have several roles. Document Processor, Manual Review Operator and Processing Supervisor
        can be limited to selected schemas.
      </p>
    </>
  );
}
~~~~

---

### 5. CREATE `src/modules/admin/users/AuditPanel.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **72 lines**.

~~~~tsx
import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AUDIT_CATEGORIES, listAuditEvents, userAdminKeys } from './userAdmin.service';
import { formatWhen } from './UsersPanel';
import { errorText } from '@/services/apiClient';

const PAGE_SIZE = 50;

/** Admin > Audit: who changed users, roles, schemas and who signed in (newest first). */
export function AuditPanel() {
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const audit = useQuery({
    queryKey: userAdminKeys.audit(category, page),
    queryFn: () => listAuditEvents(category, page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  const total = audit.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="bar" style={{ marginBottom: 8 }}>
        <label>
          Category{' '}
          <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category">
            <option value="">All</option>
            {AUDIT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <button type="button" className="btn sm" onClick={() => { void audit.refetch(); }}>Refresh</button>
      </div>

      {audit.isLoading ? <p className="note">Loading audit log...</p> : null}
      {audit.isError ? <p className="error-text" role="alert">{errorText(audit.error, 'The audit log could not be loaded.')}</p> : null}

      {audit.data ? (
        <>
          <div className="tw">
            <table>
              <thead>
                <tr><th>When</th><th>Category</th><th>Action</th><th>By</th><th>Target</th><th>Details</th></tr>
              </thead>
              <tbody>
                {audit.data.items.length === 0 ? (
                  <tr><td colSpan={6} className="muted">No events yet.</td></tr>
                ) : audit.data.items.map((event) => (
                  <tr key={event.id}>
                    <td>{formatWhen(event.occurredOn)}</td>
                    <td>{event.category}</td>
                    <td>{event.action}</td>
                    <td>{event.actorName}</td>
                    <td>{event.targetName || '—'}</td>
                    <td>{event.details ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bar" style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <span className="note">{total} event{total === 1 ? '' : 's'}</span>
            <span>
              <button type="button" className="btn sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>{' '}
              <span className="note">Page {page} of {pages}</span>{' '}
              <button type="button" className="btn sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </span>
          </div>
        </>
      ) : null}
    </>
  );
}
~~~~

---

### 6. REPLACE `src/modules/admin/pages/AdminPage.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **48 lines**.

~~~~tsx
import { useState } from 'react';
import { useAppSelector } from '@/store/hooks';
import { canAccess } from '@/app/access/roleAccess';
import { SchemaCatalogPage } from '@/features/schema-management';
import { UsersPanel } from '../users/UsersPanel';
import { RolesPanel } from '../users/RolesPanel';
import { AuditPanel } from '../users/AuditPanel';

type Tab = 'Users' | 'Roles' | 'Audit' | 'Schemas';

export function AdminPage() {
  const user = useAppSelector((state) => state.auth.user);
  const tabs: Tab[] = [
    ...(canAccess(user, 'adminUsers') ? (['Users', 'Roles'] as Tab[]) : []),
    ...(canAccess(user, 'adminAudit') ? (['Audit'] as Tab[]) : []),
    ...(canAccess(user, 'adminSchemas') ? (['Schemas'] as Tab[]) : []),
  ];
  const [selected, setSelected] = useState<Tab | null>(null);
  const tab = selected && tabs.includes(selected) ? selected : tabs[0];

  return (
    <>
      <div className="ph">
        <div>
          <h1>Admin</h1>
          <p className="sub">People, access and schemas for this tenant.</p>
        </div>
      </div>

      {tabs.length === 0 ? (
        <p className="note">You do not have access to any administration section.</p>
      ) : (
        <div className="tabs" role="tablist" aria-label="Administration sections">
          {tabs.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setSelected(item)}>
              {item}
            </button>
          ))}
        </div>
      )}

      {tab === 'Users' ? <UsersPanel /> : null}
      {tab === 'Roles' ? <RolesPanel /> : null}
      {tab === 'Audit' ? <AuditPanel /> : null}
      {tab === 'Schemas' ? <SchemaCatalogPage /> : null}
    </>
  );
}
~~~~

---

When every file above is done, continue with Part 5.
