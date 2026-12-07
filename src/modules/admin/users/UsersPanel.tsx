import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { roleLabel, SCHEMA_SCOPED_ROLES } from '@/app/access/roleAccess';
import { requestSessionRefresh } from '@/services/sessionExpiry';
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

/** A scoped role limited to selected schemas but with none left (e.g. all deleted): it grants nothing on documents. */
function hasNoSchemas(role: AdminUser['roles'][number]) {
  return SCHEMA_SCOPED_ROLES.has(role.role) && !role.allSchemas && role.schemaIds.length === 0;
}

function rolesText(user: AdminUser) {
  return user.roles.map((r) => roleLabel(r.role) + (r.allSchemas ? '' : hasNoSchemas(r) ? ' (No schemas)' : ` (${r.schemaIds.length} schema${r.schemaIds.length === 1 ? '' : 's'})`)).join(', ');
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** How long a notice stays visible. A notice that holds a link to copy by hand stays until the next action. */
export const NOTICE_TIMEOUT_MS = 3000;

/** Admin > Users: list, invite, edit, disable/enable, resend or copy the invitation link, delete. */
export function UsersPanel() {
  const queryClient = useQueryClient();
  const currentUserId = useAppSelector((state) => state.auth.user?.userId);
  const [dialogUser, setDialogUser] = useState<AdminUser | null | undefined>(undefined);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (!notice || notice.link) return undefined;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Status changes happen elsewhere (an invited user accepts in their own browser), so reload on return to the tab.
  const users = useQuery({ queryKey: userAdminKeys.users, queryFn: listUsers, refetchOnWindowFocus: 'always' });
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
            // An administrator who changed their own roles sees the new menus without signing in again.
            if (saved.id === currentUserId) requestSessionRefresh();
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
