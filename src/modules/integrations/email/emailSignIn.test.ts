import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { SignInError, signInWithPopup } from './emailSignIn';

let result: () => Response = () => HttpResponse.json({ status: 'Pending' });
const server = setupServer(
  http.post(/\/api\/v1\/email-sources\/oauth\/(google|microsoft)\/start$/, () => HttpResponse.json({ authorizationUrl: 'https://login.example/authorize', state: 's1' })),
  http.get(/\/api\/v1\/email-sources\/oauth\/result/, () => result()),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => { server.resetHandlers(); result = () => HttpResponse.json({ status: 'Pending' }); });
afterAll(() => server.close());

const fakePopup = () => ({ location: { href: '' }, closed: false, close: vi.fn() });

describe('popup sign-in (S-009C v1.1)', () => {
  it('opens the window first, then sends it to the provider and resolves from polling', async () => {
    const popup = fakePopup();
    const openWindow = vi.fn().mockReturnValue(popup);
    result = () => HttpResponse.json({ status: 'Completed', connectionId: 'c9', account: 'ap@contoso.com' });
    await expect(signInWithPopup('Microsoft365', { openWindow, pollMs: 10 })).resolves.toEqual({ connectionId: 'c9', account: 'ap@contoso.com' });
    expect(openWindow.mock.calls[0][0]).toBe('about:blank');
    expect(popup.location.href).toBe('https://login.example/authorize');
    expect(popup.close).toHaveBeenCalled();
  });

  it('reports a failed sign-in from the server', async () => {
    result = () => HttpResponse.json({ status: 'Failed', error: 'Access was not granted.' });
    await expect(signInWithPopup('Gmail', { openWindow: () => fakePopup() as unknown as Window, pollMs: 10 })).rejects.toThrow('Access was not granted.');
  });

  it('reports an expired sign-in', async () => {
    result = () => HttpResponse.json({ title: 'SignInNotFound' }, { status: 404 });
    await expect(signInWithPopup('Gmail', { openWindow: () => fakePopup() as unknown as Window, pollMs: 10 })).rejects.toThrow('The sign-in did not finish on the server.');
  });

  it('is cancelled by the caller and times out', async () => {
    const controller = new AbortController();
    const pending = signInWithPopup('Gmail', { openWindow: () => fakePopup() as unknown as Window, pollMs: 10, signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ cancelled: true });
    await expect(signInWithPopup('Gmail', { openWindow: () => fakePopup() as unknown as Window, pollMs: 10, timeoutMs: 30 })).rejects.toThrow('Sign-in took too long. Try again.');
  });

  it('fails clearly when the popup is blocked', async () => {
    await expect(signInWithPopup('Gmail', { openWindow: () => null })).rejects.toBeInstanceOf(SignInError);
  });
});
