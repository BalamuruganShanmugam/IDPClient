import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AcceptInvitationPage } from './AcceptInvitationPage';

const server = setupServer(
  http.post(/\/api\/v1\/auth\/invitations\/inspect$/, async ({ request }) => {
    const { token } = (await request.json()) as { token: string };
    if (token === 'good') return HttpResponse.json({ status: 'Valid', name: 'Priya', email: 'priya@corp.com', expiresOn: '2026-12-09T10:00:00Z' });
    if (token === 'old') return HttpResponse.json({ status: 'Expired', name: 'Priya', email: 'priya@corp.com', expiresOn: '2026-11-01T10:00:00Z' });
    return HttpResponse.json({ status: 'Invalid', name: null, email: null, expiresOn: null });
  }),
  http.post(/\/api\/v1\/auth\/invitations\/accept$/, async ({ request }) => {
    const body = (await request.json()) as { password: string; confirmPassword: string };
    if (body.password !== body.confirmPassword) {
      return HttpResponse.json({ title: 'InvitationInvalid', status: 400, detail: 'Passwords do not match.', errors: [{ field: 'confirmPassword', message: 'Passwords do not match.' }] }, { status: 400 });
    }
    return HttpResponse.json({ email: 'priya@corp.com' });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function open(token?: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/accept-invitation${token ? `?token=${token}` : ''}`]}>
        <Routes>
          <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('accept invitation', () => {
  it('greets the invited user and sets the password', async () => {
    open('good');
    expect(await screen.findByText('priya@corp.com')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'Passw0rd1');
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByRole('heading', { name: 'Password set' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to sign in' }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('shows field errors from the server', async () => {
    open('good');
    await screen.findByText('priya@corp.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'other');
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
  });

  it('explains an expired link', async () => {
    open('old');
    expect(await screen.findByRole('heading', { name: 'Invitation expired' })).toBeInTheDocument();
  });

  it('explains an invalid or missing link', async () => {
    open('nope');
    expect(await screen.findByRole('heading', { name: 'Invitation link not valid' })).toBeInTheDocument();
  });

  it('a link without a token is not valid', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Invitation link not valid' })).toBeInTheDocument();
  });
});
