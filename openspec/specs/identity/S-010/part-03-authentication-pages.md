# S-010-IMPL Client (bold-idp) — Part 3 of 5: Authentication pages

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Part 3 changes the sign-in page (in development the bootstrap administrator is pre-filled) and adds the accept-invitation, forgot-password and reset-password pages.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/modules/authentication/pages/LoginPage.tsx` | REPLACE | 84 |
| 2 | `src/modules/authentication/pages/AcceptInvitationPage.tsx` | CREATE | 105 |
| 3 | `src/modules/authentication/pages/ForgotPasswordPage.tsx` | CREATE | 56 |
| 4 | `src/modules/authentication/pages/ResetPasswordPage.tsx` | CREATE | 96 |

---

### 1. REPLACE `src/modules/authentication/pages/LoginPage.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **84 lines**.

~~~~tsx
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useLocalization } from '@/app/providers/LocalizationProvider';
import { signIn } from '@/services/auth.service';
import { useAppDispatch } from '@/store/hooks';
import { setAuthenticatedUser } from '@/store/authSlice';
import { setActiveTenant } from '@/store/tenantSlice';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

type LoginFormValues = z.infer<typeof schema>;

/**
 * Development only: the bootstrap administrator from the server's appsettings.Development.json, pre-filled so a
 * developer can sign in with one click. Production builds (npm run build) start with empty fields.
 */
const DEV_DEFAULTS: LoginFormValues = import.meta.env.DEV
  ? { email: 'john@bold-idp.local', password: 'demo1234' }
  : { email: '', password: '' };

/** Where to go after sign-in: the page the user was sent away from, else the dashboard. */
function targetAfterSignIn(state: unknown) {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && from !== AppRoutes.login ? from : AppRoutes.dashboard;
}

export function LoginPage() {
  const { t } = useLocalization();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEV_DEFAULTS,
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const session = await signIn(values.email, values.password);
      dispatch(setAuthenticatedUser(session.user));
      dispatch(setActiveTenant(session.tenant));
      navigate(targetAfterSignIn(location.state), { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Sign-in failed. Try again.');
    }
  };

  return (
    <div className="panel card" style={{ maxWidth: 480, margin: '64px auto' }}>
      <h1>{t('loginTitle')}</h1>
      <p className="muted">{t('loginSubtitle')}</p>
      <form className="form-grid" onSubmit={handleSubmit(onSubmit)} noValidate>
        <label className="field">
          <span>Email</span>
          <input {...register('email')} type="email" autoComplete="username" autoFocus={!DEV_DEFAULTS.email} aria-invalid={Boolean(errors.email)} />
          {errors.email ? <span className="error-text">{errors.email.message}</span> : null}
        </label>
        <label className="field">
          <span>Password</span>
          <input {...register('password')} type="password" autoComplete="current-password" aria-invalid={Boolean(errors.password)} />
          {errors.password ? <span className="error-text">{errors.password.message}</span> : null}
        </label>
        <Link to={AppRoutes.forgotPassword} style={{ justifySelf: 'start' }}>Forgot password?</Link>
        {serverError ? <div className="error-text" role="alert">{serverError}</div> : null}
        <button type="submit" className="primary-button" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : t('loginButton')}
        </button>
      </form>
      <p className="muted" style={{ marginTop: 12 }}>
        New user? Open the invitation link your administrator sent you to set your password.
      </p>
    </div>
  );
}
~~~~

---

### 2. CREATE `src/modules/authentication/pages/AcceptInvitationPage.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **105 lines**.

~~~~tsx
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
~~~~

---

### 3. CREATE `src/modules/authentication/pages/ForgotPasswordPage.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **56 lines**.

~~~~tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { errorText } from '@/services/apiClient';
import { requestPasswordReset } from '@/services/passwordReset.service';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Public page: the user enters their email and gets a reset link by email. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const request = useMutation({ mutationFn: () => requestPasswordReset(email.trim()) });
  const invalid = touched && !EMAIL.test(email.trim());

  if (request.isSuccess) {
    return (
      <div className="panel card" style={{ maxWidth: 480, margin: '64px auto' }}>
        <h1>Check your email</h1>
        <p className="muted">
          If an account exists for <b>{email.trim()}</b>, we have sent a link to reset your password. The link works for one hour.
        </p>
        <p className="muted">No email? Check your spam folder, or ask your administrator to reset your password.</p>
        <Link to={AppRoutes.login}>Back to sign in</Link>
      </div>
    );
  }

  return (
    <div className="panel card" style={{ maxWidth: 480, margin: '64px auto' }}>
      <h1>Forgot your password?</h1>
      <p className="muted">Enter the email you sign in with. We will send you a link to set a new password.</p>
      <form
        className="form-grid"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setTouched(true);
          if (EMAIL.test(email.trim())) request.mutate();
        }}
      >
        <div className="field">
          <label htmlFor="forgot-email">Email</label>
          <input id="forgot-email" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={invalid} aria-describedby={invalid ? 'forgot-email-error' : undefined} />
          {invalid ? <span id="forgot-email-error" className="error-text">Enter a valid email address</span> : null}
        </div>
        {request.isError ? <div className="error-text" role="alert">{errorText(request.error, 'The request could not be sent. Try again.')}</div> : null}
        <button type="submit" className="primary-button" disabled={request.isPending}>
          {request.isPending ? 'Sending...' : 'Send reset link'}
        </button>
      </form>
      <p className="muted" style={{ marginTop: 12 }}><Link to={AppRoutes.login}>Back to sign in</Link></p>
    </div>
  );
}
~~~~

---

### 4. CREATE `src/modules/authentication/pages/ResetPasswordPage.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **96 lines**.

~~~~tsx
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
~~~~

---

When every file above is done, continue with Part 4.
