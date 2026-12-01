import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';

let forgotBodies: unknown[] = [];
const server = setupServer(
  http.post(/\/api\/v1\/auth\/forgot-password$/, async ({ request }) => {
    forgotBodies.push(await request.json());
    return HttpResponse.json({ message: 'If an account exists for that email, a password reset link has been sent.' }, { status: 202 });
  }),
  http.post(/\/api\/v1\/auth\/password-reset\/inspect$/, async ({ request }) => {
    const { token } = (await request.json()) as { token: string };
    if (token === 'good') return HttpResponse.json({ status: 'Valid', email: 'ravi@corp.com', expiresOn: '2026-11-25T11:00:00Z' });
    if (token === 'old') return HttpResponse.json({ status: 'Expired', email: 'ravi@corp.com', expiresOn: '2026-11-25T08:00:00Z' });
    return HttpResponse.json({ status: 'Invalid', email: null, expiresOn: null });
  }),
  http.post(/\/api\/v1\/auth\/reset-password$/, async ({ request }) => {
    const body = (await request.json()) as { password: string; confirmPassword: string };
    if (body.password !== body.confirmPassword) {
      return HttpResponse.json({ title: 'PasswordResetInvalid', status: 400, detail: 'Passwords do not match.', errors: [{ field: 'confirmPassword', message: 'Passwords do not match.' }] }, { status: 400 });
    }
    return HttpResponse.json({ email: 'ravi@corp.com' });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => { forgotBodies = []; });

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('forgot password', () => {
  it('sends the request and shows the same confirmation for any email', async () => {
    open('/forgot-password');
    await userEvent.type(screen.getByLabelText('Email'), 'ravi@corp.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(forgotBodies).toEqual([{ email: 'ravi@corp.com' }]);
  });

  it('checks the email format before sending', async () => {
    open('/forgot-password');
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(forgotBodies).toEqual([]);
  });
});

describe('reset password', () => {
  it('sets the new password', async () => {
    open('/reset-password?token=good');
    expect(await screen.findByText('ravi@corp.com')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('New password'), 'Changed123');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'Changed123');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to sign in' }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('shows field errors from the server', async () => {
    open('/reset-password?token=good');
    await screen.findByText('ravi@corp.com');
    await userEvent.type(screen.getByLabelText('New password'), 'Changed123');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'other');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
  });

  it('explains an expired link and offers a new one', async () => {
    open('/reset-password?token=old');
    expect(await screen.findByRole('heading', { name: 'Reset link expired' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a new link' })).toBeInTheDocument();
  });

  it('explains an invalid or missing link', async () => {
    open('/reset-password?token=nope');
    expect(await screen.findByRole('heading', { name: 'Reset link not valid' })).toBeInTheDocument();
  });
});
