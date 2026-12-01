import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from './apiClient';
import { acceptInvitation, inspectInvitation } from './invitation.service';
import { inspectPasswordReset, requestPasswordReset, resetPassword } from './passwordReset.service';

let bodies: Record<string, unknown>;
const record = (name: string, reply: () => Response) => http.post(new RegExp(`/api/v1/auth/${name}$`), async ({ request }) => {
  bodies[name] = await request.json();
  return reply();
});

const server = setupServer(
  record('invitations/inspect', () => HttpResponse.json({ status: 'Valid', name: 'Priya', email: 'priya@corp.com', expiresOn: '2026-12-09T10:00:00Z' })),
  record('invitations/accept', () => HttpResponse.json({ email: 'priya@corp.com' })),
  record('forgot-password', () => HttpResponse.json({ message: 'If an account exists for that email, a password reset link has been sent.' }, { status: 202 })),
  record('password-reset/inspect', () => HttpResponse.json({ status: 'Expired', email: 'ravi@corp.com', expiresOn: '2026-11-20T10:00:00Z' })),
  record('reset-password', () => HttpResponse.json({ email: 'ravi@corp.com' })),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => { bodies = {}; });

describe('invitation service', () => {
  it('inspects a token without accepting it', async () => {
    await expect(inspectInvitation('inv-1')).resolves.toMatchObject({ status: 'Valid', email: 'priya@corp.com' });
    expect(bodies['invitations/inspect']).toEqual({ token: 'inv-1' });
    expect(bodies['invitations/accept']).toBeUndefined();
  });

  it('accepts with token, password and confirmation', async () => {
    await expect(acceptInvitation('inv-1', 'Secret123!', 'Secret123!')).resolves.toEqual({ email: 'priya@corp.com' });
    expect(bodies['invitations/accept']).toEqual({ token: 'inv-1', password: 'Secret123!', confirmPassword: 'Secret123!' });
  });

  it('exposes field errors from a rejected acceptance', async () => {
    server.use(http.post(/\/api\/v1\/auth\/invitations\/accept$/, () => HttpResponse.json(
      { title: 'InvitationInvalid', status: 400, detail: 'Passwords do not match.', errors: [{ field: 'confirmPassword', message: 'Passwords do not match.' }] },
      { status: 400 },
    )));
    const error = await acceptInvitation('inv-1', 'a', 'b').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fieldErrors).toEqual([{ field: 'confirmPassword', message: 'Passwords do not match.' }]);
  });
});

describe('password reset service', () => {
  it('requests a reset link for an email and resolves on 202', async () => {
    await expect(requestPasswordReset('ravi@corp.com')).resolves.toBeUndefined();
    expect(bodies['forgot-password']).toEqual({ email: 'ravi@corp.com' });
  });

  it('reports an expired reset link', async () => {
    await expect(inspectPasswordReset('rst-1')).resolves.toMatchObject({ status: 'Expired' });
    expect(bodies['password-reset/inspect']).toEqual({ token: 'rst-1' });
  });

  it('sets a new password', async () => {
    await expect(resetPassword('rst-1', 'NewPass1!', 'NewPass1!')).resolves.toEqual({ email: 'ravi@corp.com' });
    expect(bodies['reset-password']).toEqual({ token: 'rst-1', password: 'NewPass1!', confirmPassword: 'NewPass1!' });
  });
});
