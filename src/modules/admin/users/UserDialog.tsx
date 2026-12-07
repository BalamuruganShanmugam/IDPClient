import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';
import { ApiError } from '@/services/apiClient';
import { ROLE_LABELS, ROLE_ORDER } from '@/app/access/roleAccess';
import {
  createUser,
  updateUser,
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

type RoleState = Record<string, { selected: boolean }>;

function initialRoles(user: AdminUser | null): RoleState {
  const state: RoleState = {};
  for (const role of ROLE_ORDER) {
    const assignment = user?.roles.find((r) => r.role === role);
    state[role] = {
      selected: Boolean(assignment),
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

/** Invite a user or edit one: name, email (editable until the invitation is accepted) and roles. */
export function UserDialog({ user, onClose, onSaved }: Props) {
  const editing = user !== null;
  const emailLocked = editing && !['Invited', 'Expired'].includes(user.status);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [roles, setRoles] = useState<RoleState>(() => initialRoles(user));

  const save = useMutation({
    mutationFn: (input: UserInput) => (editing ? updateUser(user.id, input) : createUser(input)),
    onSuccess: (saved) => onSaved(saved, !editing),
  });
  const errors = save.isError ? errorsFrom(save.error) : {};

  const setRole = (role: string, patch: Partial<RoleState[string]>) =>
    setRoles((current) => ({ ...current, [role]: { ...current[role], ...patch } }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    // Every role covers all current and future schemas, so a newly published schema is available without editing the user.
    const assignments: RoleAssignmentDto[] = ROLE_ORDER.filter((role) => roles[role].selected).map((role) => ({
      role,
      allSchemas: true,
      schemaIds: [],
    }));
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
            return (
              <div key={role} className="card" style={{ padding: 10, marginBottom: 8 }}>
                <label className="tog">
                  <input type="checkbox" checked={state.selected} onChange={(e) => setRole(role, { selected: e.target.checked })} />
                  {' '}{ROLE_LABELS[role]}
                </label>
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
