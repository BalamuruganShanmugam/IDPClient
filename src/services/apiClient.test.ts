import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, DEFAULT_TIMEOUT_MS, UPLOAD_TIMEOUT_MS, describeErrorBody, requestJson } from './apiClient';

afterEach(() => vi.restoreAllMocks());

const respond = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

describe('error messages (ProblemDetails)', () => {
  it('shows detail and field messages, not a generic status text', () => {
    const r = describeErrorBody({ title: 'Validation Error', detail: 'The request is invalid.', errors: [{ field: 'Name', message: 'Name is required.' }, { field: 'body', message: 'The value is not valid.' }], correlationId: 'c1' }, 'fallback');
    expect(r.message).toBe('The request is invalid. Name: Name is required.; The value is not valid.');
    expect(r.fieldErrors).toHaveLength(2);
    expect(r.correlationId).toBe('c1');
  });
  it('falls back to title, then to the older message/error shapes, then to the fallback', () => {
    expect(describeErrorBody({ title: 'Conflict' }, 'f').message).toBe('Conflict');
    expect(describeErrorBody({ message: 'Old style' }, 'f').message).toBe('Old style');
    expect(describeErrorBody({ error: 'Older' }, 'f').message).toBe('Older');
    expect(describeErrorBody(null, 'f').message).toBe('f');
    expect(describeErrorBody([], 'f').message).toBe('f');
  });
  it('requestJson throws an ApiError carrying the status and field errors', async () => {
    respond(400, { title: 'Validation Error', detail: 'The request is invalid.', errors: [{ field: 'Email', message: 'Bad email.' }] });
    const error = (await requestJson('/x').catch((e) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toContain('Email: Bad email.');
    expect(error.fieldErrors).toEqual([{ field: 'Email', message: 'Bad email.' }]);
  });
  it('keeps the status text when the body is not JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('boom', { status: 500 }));
    const error = (await requestJson('/x').catch((e) => e)) as ApiError;
    expect(error.message).toBe('Request failed with status 500');
  });
});

describe('timeouts', () => {
  it('uses 60 seconds for normal calls and keeps 300 seconds for uploads', () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(60_000);
    expect(UPLOAD_TIMEOUT_MS).toBe(300_000);
  });
  it('reports a timeout when a call is aborted', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('Aborted', 'AbortError'));
    await expect(requestJson('/x')).rejects.toThrow('Request timed out');
  });
});

describe('bearer token', () => {
  afterEach(() => window.localStorage.clear());

  it('sends the stored token on every JSON request', async () => {
    window.localStorage.setItem('bold-idp-auth-token', 'tok-1');
    const spy = respond(200, { ok: true });
    await requestJson('/x');
    const headers = spy.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok-1');
  });

  it('sends no Authorization header without a token', async () => {
    const spy = respond(200, { ok: true });
    await requestJson('/x');
    const headers = spy.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it('errorText shows each server message once', async () => {
    const { errorText } = await import('./apiClient');
    respond(409, { title: 'UserConflict', detail: 'You cannot disable or delete your own account.', errors: [{ field: '', message: 'You cannot disable or delete your own account.' }] });
    const error = await requestJson('/x').catch((e) => e);
    expect(errorText(error)).toBe('You cannot disable or delete your own account.');
  });
});
