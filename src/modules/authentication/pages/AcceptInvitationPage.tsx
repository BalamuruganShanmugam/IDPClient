import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { ApiError } from '@/services/apiClient';
import { acceptInvitation, inspectInvitation } from '@/services/invitation.service';

const PASSWORD_RULE = 'At least 8 characters, with a letter and a number.';

/** Public page opened from the invitation link (/accept-invitation?token=...): the invited user sets a password. */
export function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const info = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => inspectInvitation(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
  });

  const accept = useMutation({ mutationFn: () => acceptInvitation(token, password, confirmPassword) });

  const fieldErrors: Record<string, string> = {};
  let generalError: string | null = null;
  if (accept.error instanceof ApiError && accept.error.fieldErrors.length > 0) {
    for (const item of accept.error.fieldErrors) fieldErrors[item.field] = item.message;
  } else if (accept.error instanceof Error) {
    generalError = accept.error.message;
  }

  const card = (children: React.ReactNode) => (
    <div className="panel card" style={{ maxWidth: 480, margin: '64px auto' }}>{children}</div>
  );

  if (accept.isSuccess) {
    return card(
      <>
        <h1>Password set</h1>
        <p className="muted">Your account is ready. Sign in with {accept.data.email} and your new password.</p>
        <Link className="primary-button" to={AppRoutes.login}>Go to sign in</Link>
      </>,
    );
  }

  if (!token || info.data?.status === 'Invalid' || info.data?.status === 'Expired' || fieldErrors.token) {
    const expired = info.data?.status === 'Expired';
    return card(
      <>
        <h1>{expired ? 'Invitation expired' : 'Invitation link not valid'}</h1>
        <p className="muted">
          {expired
            ? 'This invitation link has expired.'
            : 'This invitation link is invalid or has already been used.'}{' '}
          Ask your administrator to send you a new invitation.
        </p>
        <Link to={AppRoutes.login}>Go to sign in</Link>
      </>,
    );
  }

  if (info.isLoading) return card(<p className="muted">Checking your invitation...</p>);

  if (info.isError) {
    return card(
      <>
        <h1>Something went wrong</h1>
        <p className="error-text" role="alert">{info.error instanceof Error ? info.error.message : 'The invitation could not be checked.'}</p>
        <button type="button" className="secondary-button" onClick={() => { void info.refetch(); }}>Try again</button>
      </>,
    );
  }

  return card(
    <>
      <h1>Set your password</h1>
      <p className="muted">
        Welcome{info.data?.name ? `, ${info.data.name}` : ''}. Choose a password for <b>{info.data?.email}</b>.
      </p>
      <form
        className="form-grid"
        noValidate
        onSubmit={(event) => { event.preventDefault(); accept.mutate(); }}
      >
        <div className="field">
          <label htmlFor="invite-password">Password</label>
          <input id="invite-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(fieldErrors.password)} aria-describedby="invite-password-hint" autoFocus />
          <span id="invite-password-hint" className={fieldErrors.password ? 'error-text' : 'note'}>{fieldErrors.password ?? PASSWORD_RULE}</span>
        </div>
        <div className="field">
          <label htmlFor="invite-confirm">Confirm password</label>
          <input id="invite-confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} aria-invalid={Boolean(fieldErrors.confirmPassword)} aria-describedby={fieldErrors.confirmPassword ? 'invite-confirm-error' : undefined} />
          {fieldErrors.confirmPassword ? <span id="invite-confirm-error" className="error-text">{fieldErrors.confirmPassword}</span> : null}
        </div>
        {generalError ? <div className="error-text" role="alert">{generalError}</div> : null}
        <button type="submit" className="primary-button" disabled={accept.isPending}>
          {accept.isPending ? 'Saving...' : 'Set password'}
        </button>
      </form>
    </>,
  );
}
