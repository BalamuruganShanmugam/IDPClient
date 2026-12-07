import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { NOTICE_TIMEOUT_MS, UsersPanel } from './UsersPanel';
import type { AdminUser } from './userAdmin.service';

const john: AdminUser = {
  id: 'u-john', name: 'John', email: 'john@bold-idp.local', status: 'Active',
  roles: [{ role: 'TenantAdmin', allSchemas: true, schemaIds: [] }], invitationExpiresOn: null,
  createdOn: '2026-11-20T10:00:00Z', lastLoginOn: '2026-11-25T09:00:00Z', allowedActions: ['Edit', 'ResetPassword'],
};
const ravi: AdminUser = {
  id: 'u-ravi', name: 'Ravi', email: 'ravi@corp.com', status: 'Active',
  roles: [{ role: 'ManualReviewOperator', allSchemas: true, schemaIds: [] }], invitationExpiresOn: null,
  createdOn: '2026-11-20T10:00:00Z', lastLoginOn: '2026-11-24T09:00:00Z', allowedActions: ['Edit', 'ResetPassword', 'Disable', 'Delete'],
};
const priya: AdminUser = {
  id: 'u-priya', name: 'Priya', email: 'priya@corp.com', status: 'Invited',
  roles: [{ role: 'ProcessingSupervisor', allSchemas: false, schemaIds: ['pkg_invoice'] }], invitationExpiresOn: '2026-12-09T10:00:00Z',
  createdOn: '2026-11-25T10:00:00Z', lastLoginOn: null, allowedActions: ['Edit', 'ResendInvite', 'Delete'],
};

let users: AdminUser[];
let lastCreate: unknown;
let resendDelivery: string;
let resetDelivery: string;
const server = setupServer(
  http.get(/\/api\/v1\/admin\/users$/, () => HttpResponse.json(users)),
  http.get(/\/api\/v1\/admin\/users\/schema-options$/, () => HttpResponse.json([{ id: 'pkg_invoice', name: 'Invoice' }, { id: 'pkg_po', name: 'Purchase Order' }])),
  http.post(/\/api\/v1\/admin\/users$/, async ({ request }) => {
    lastCreate = await request.json();
    const body = lastCreate as { name: string; email: string; roles: AdminUser['roles'] };
    if (!body.name || !body.email) {
      return HttpResponse.json({ title: 'UserInvalid', status: 400, detail: 'Enter name and email on General tab', errors: [{ field: 'general', message: 'Enter name and email on General tab' }] }, { status: 400 });
    }
    const created: AdminUser = { ...priya, id: 'u-new', name: body.name, email: body.email, roles: body.roles };
    users = [...users, created];
    return HttpResponse.json({ ...created, invitationDelivery: 'Sent' }, { status: 201 });
  }),
  http.post(/\/api\/v1\/admin\/users\/u-priya\/resend-invitation$/, () => HttpResponse.json({ ...priya, invitationDelivery: resendDelivery })),
  http.post(/\/api\/v1\/admin\/users\/u-priya\/invitation-link$/, () => HttpResponse.json({ acceptUrl: 'http://localhost:5173/accept-invitation?token=abc', expiresOn: '2026-12-09T10:00:00Z' })),
  http.post(/\/api\/v1\/admin\/users\/u-ravi\/reset-password$/, () => HttpResponse.json({ delivery: resetDelivery, expiresOn: '2026-11-26T10:00:00Z' })),
  http.post(/\/api\/v1\/admin\/users\/u-ravi\/password-reset-link$/, () => HttpResponse.json({ acceptUrl: 'http://localhost:5173/reset-password?token=xyz', expiresOn: '2026-11-26T10:00:00Z' })),
  http.delete(/\/api\/v1\/admin\/users\/u-priya$/, () => { users = users.filter((u) => u.id !== 'u-priya'); return new HttpResponse(null, { status: 204 }); }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); vi.restoreAllMocks(); focusManager.setFocused(undefined); });
afterAll(() => server.close());
beforeEach(() => { users = [john, priya, ravi]; lastCreate = undefined; resendDelivery = 'Sent'; resetDelivery = 'Sent'; });

function renderPanel() {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u-john', userName: 'John', email: 'john@bold-idp.local', role: 'TenantAdmin', tenantId: 't', tenantName: 'T' }));
  return render(
    <Provider store={store}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } } })}>
        <UsersPanel />
      </QueryClientProvider>
    </Provider>,
  );
}

const row = async (name: string) => (await screen.findByText(name)).closest('tr') as HTMLElement;

describe('UsersPanel scoped roles', () => {
  it('flags a scoped role limited to selected schemas with none left as "No schemas"', async () => {
    users = [john, { ...priya, roles: [{ role: 'DocumentProcessor', allSchemas: false, schemaIds: [] }] }];
    renderPanel();
    expect(within(await row('Priya')).getByText('Document Processor (No schemas)')).toBeInTheDocument();
  });
});

describe('Admin > Users', () => {
  it('lists users with roles, status and only the allowed actions', async () => {
    renderPanel();
    const johnRow = await row('John');
    expect(within(johnRow).getByText('(you)')).toBeInTheDocument();
    expect(within(johnRow).getByText('Tenant Administrator')).toBeInTheDocument();
    expect(within(johnRow).queryByRole('button', { name: 'Delete' })).toBeNull();

    const priyaRow = await row('Priya');
    expect(within(priyaRow).getByText('Processing Supervisor (1 schema)')).toBeInTheDocument();
    expect(within(priyaRow).getByText('Invited')).toBeInTheDocument();
    expect(within(priyaRow).getByRole('button', { name: 'Copy invite link' })).toBeInTheDocument();
    expect(within(priyaRow).queryByRole('button', { name: 'Disable' })).toBeNull();
  });

  it('invites a user with access to all current and future schemas', async () => {
    renderPanel();
    await screen.findByText('John');
    await userEvent.click(screen.getByRole('button', { name: 'Invite user' }));
    const dialog = screen.getByRole('dialog', { name: 'Invite user' });
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Marco');
    await userEvent.type(within(dialog).getByLabelText('Email'), 'marco@corp.com');
    await userEvent.click(within(dialog).getByLabelText('Manual Review Operator'));
    expect(within(dialog).queryByLabelText(/Allow all current and future schemas/)).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Invite' }));

    expect(await screen.findByText('The invitation email was sent to marco@corp.com.')).toBeInTheDocument();
    expect(lastCreate).toEqual({ name: 'Marco', email: 'marco@corp.com', roles: [{ role: 'ManualReviewOperator', allSchemas: true, schemaIds: [] }] });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByText('Marco')).toBeInTheDocument();
  });

  it('shows the server validation message in the dialog', async () => {
    renderPanel();
    await screen.findByText('John');
    await userEvent.click(screen.getByRole('button', { name: 'Invite user' }));
    const dialog = screen.getByRole('dialog', { name: 'Invite user' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Invite' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Enter name and email on General tab');
  });

  it('closes a notice by itself after 3 seconds', async () => {
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Resend invite' }));
    expect(await screen.findByText('A new invitation email was sent to priya@corp.com. Older links no longer work.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('A new invitation email was sent to priya@corp.com. Older links no longer work.')).toBeNull(), { timeout: NOTICE_TIMEOUT_MS + 1500 });
  });

  it('keeps a notice open while it holds a link to copy by hand', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Copy invite link' }));
    expect(await screen.findByLabelText('Link to send')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, NOTICE_TIMEOUT_MS + 300));
    expect(screen.getByLabelText('Link to send')).toBeInTheDocument();
  });

  it('resend says whether the email went out', async () => {
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Resend invite' }));
    expect(await screen.findByText('A new invitation email was sent to priya@corp.com. Older links no longer work.')).toBeInTheDocument();
  });

  it('resend explains a failed email and points to Copy invite link', async () => {
    resendDelivery = 'Failed';
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Resend invite' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('the email could not be sent. Use Copy invite link');
  });

  it('resend without a mail server points to Copy invite link', async () => {
    resendDelivery = 'NotConfigured';
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Resend invite' }));
    expect(await screen.findByText(/Email delivery is not set up, so use Copy invite link/)).toBeInTheDocument();
  });

  it('copies the invitation link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Copy invite link' }));
    expect(await screen.findByText(/Invitation link for priya@corp.com copied/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('http://localhost:5173/accept-invitation?token=abc');
  });

  it('shows the link to copy by hand when the clipboard is blocked', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Copy invite link' }));
    expect(await screen.findByLabelText('Link to send')).toHaveValue('http://localhost:5173/accept-invitation?token=abc');
  });

  it('active users get Reset password and Copy reset link; invited users do not', async () => {
    renderPanel();
    const raviRow = await row('Ravi');
    expect(within(raviRow).getByRole('button', { name: 'Reset password' })).toBeInTheDocument();
    expect(within(raviRow).getByRole('button', { name: 'Copy reset link' })).toBeInTheDocument();
    expect(within(await row('Priya')).queryByRole('button', { name: 'Reset password' })).toBeNull();
  });

  it('Reset password reports the email result', async () => {
    renderPanel();
    await userEvent.click(within(await row('Ravi')).getByRole('button', { name: 'Reset password' }));
    expect(await screen.findByText(/A password reset email was sent to ravi@corp.com/)).toBeInTheDocument();
  });

  it('Reset password without a mail server points to Copy reset link', async () => {
    resetDelivery = 'NotConfigured';
    renderPanel();
    await userEvent.click(within(await row('Ravi')).getByRole('button', { name: 'Reset password' }));
    expect(await screen.findByText(/email delivery is not set up. Use Copy reset link/)).toBeInTheDocument();
  });

  it('Copy reset link copies the link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPanel();
    await userEvent.click(within(await row('Ravi')).getByRole('button', { name: 'Copy reset link' }));
    expect(await screen.findByText(/Password reset link for ravi@corp.com copied/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('http://localhost:5173/reset-password?token=xyz');
  });

  it('deletes after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPanel();
    await userEvent.click(within(await row('Priya')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Priya was deleted.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('cell', { name: /^Priya$/ })).toBeNull());
  });
  it('reloads the list when the admin returns to the browser tab', async () => {
    renderPanel();
    expect(within(await row('Priya')).getByText('Invited')).toBeInTheDocument();
    users = users.map((u) => (u.id === 'u-priya' ? { ...u, status: 'Active' } : u));
    // The browser tab loses focus while the invited user accepts, then the admin comes back.
    act(() => { focusManager.setFocused(false); });
    act(() => { focusManager.setFocused(true); });
    await waitFor(() => expect(within(screen.getByText('Priya').closest('tr') as HTMLElement).getByText('Active')).toBeInTheDocument());
  });
});
