import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_KEY, authorizationHeader, readAuthToken, reportUnauthorized } from './httpBase';
import { setUnauthorizedHandler } from './sessionExpiry';

afterEach(() => { window.localStorage.clear(); setUnauthorizedHandler(null); vi.restoreAllMocks(); });

describe('shared HTTP base', () => {
  it('reads the stored bearer token and builds the header', () => {
    expect(readAuthToken()).toBeNull();
    expect(authorizationHeader()).toEqual({});
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'abc');
    expect(readAuthToken()).toBe('abc');
    expect(authorizationHeader()).toEqual({ Authorization: 'Bearer abc' });
  });
  it('returns no token when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(readAuthToken()).toBeNull();
  });
  it('reports only a 401', () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    reportUnauthorized(403, '/x');
    reportUnauthorized(500, '/x');
    expect(handler).not.toHaveBeenCalled();
    reportUnauthorized(401, '/x');
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
