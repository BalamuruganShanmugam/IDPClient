import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { ApiError } from '@/services/apiClient';
import { inspectPasswordReset, resetPassword } from '@/services/passwordReset.service';

const PASSWORD_RULE = 'At least 8 characters, with a letter and a number.';

/** Public page opened from the reset email (/reset-password?token=...): the user sets a new password. */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const info = useQuery({
    queryKey: ['password-reset', token],
    queryFn: () => inspectPasswordReset(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
  });
  const reset = useMutation({ mutationFn: () => resetPassword(token, password, confirmPassword) });

  const fieldErrors: Record<string, string> = {};
  let generalError: string | null = null;
  if (reset.error instanceof ApiError && reset.error.fieldErrors.length > 0) {
    for (const item of reset.error.fieldErrors) fieldErrors[item.field] = item.message;
  } else if (reset.error instanceof Error) {
    generalError = reset.error.message;
  }

  const card = (children: React.ReactNode) => (
    <div className="panel card" style={{ maxWidth: 480, margin: '64px auto' }}>{children}</div>
  );

  if (reset.isSuccess) {
    return card(
      <>
        <h1>Password changed</h1>
        <p className="muted">Your password was changed and you were signed out everywhere. Sign in with {reset.data.email} and your new password.</p>
        <Link className="primary-button" to={AppRoutes.login}>Go to sign in</Link>
      </>,
    );
  }

  if (!token || info.data?.status === 'Invalid' || info.data?.status === 'Expired' || fieldErrors.token) {
    const expired = info.data?.status === 'Expired';
    return card(
      <>
        <h1>{expired ? 'Reset link expired' : 'Reset link not valid'}</h1>
        <p className="muted">
          {expired ? 'This password reset link has expired.' : 'This password reset link is invalid or has already been used.'}{' '}
          Request a new link and use the newest email.
        </p>
        <Link to={AppRoutes.forgotPassword}>Request a new link</Link>
      </>,
    );
  }

  if (info.isLoading) return card(<p className="muted">Checking your reset link...</p>);

  if (info.isError) {
    return card(
      <>
        <h1>Something went wrong</h1>
        <p className="error-text" role="alert">{info.error instanceof Error ? info.error.message : 'The reset link could not be checked.'}</p>
        <button type="button" className="secondary-button" onClick={() => { void info.refetch(); }}>Try again</button>
      </>,
    );
  }

  return card(
    <>
      <h1>Set a new password</h1>
      <p className="muted">Choose a new password for <b>{info.data?.email}</b>.</p>
      <form className="form-grid" noValidate onSubmit={(event) => { event.preventDefault(); reset.mutate(); }}>
        <div className="field">
          <label htmlFor="reset-password">New password</label>
          <input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(fieldErrors.password)} aria-describedby="reset-password-hint" autoFocus />
          <span id="reset-password-hint" className={fieldErrors.password ? 'error-text' : 'note'}>{fieldErrors.password ?? PASSWORD_RULE}</span>
        </div>
        <div className="field">
          <label htmlFor="reset-confirm">Confirm new password</label>
          <input id="reset-confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} aria-invalid={Boolean(fieldErrors.confirmPassword)} aria-describedby={fieldErrors.confirmPassword ? 'reset-confirm-error' : undefined} />
          {fieldErrors.confirmPassword ? <span id="reset-confirm-error" className="error-text">{fieldErrors.confirmPassword}</span> : null}
        </div>
        {generalError ? <div className="error-text" role="alert">{generalError}</div> : null}
        <button type="submit" className="primary-button" disabled={reset.isPending}>
          {reset.isPending ? 'Saving...' : 'Change password'}
        </button>
      </form>
    </>,
  );
}
