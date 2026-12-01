import { afterEach, describe, expect, it, vi } from 'vitest';
import { notifyUnauthorized, setUnauthorizedHandler } from './sessionExpiry';

afterEach(() => setUnauthorizedHandler(null));

describe('401 handling', () => {
  it('calls the registered handler on a 401', () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    notifyUnauthorized('/api/v1/documents');
    expect(handler).toHaveBeenCalledTimes(1);
  });
  it('ignores a 401 from the login request (wrong credentials)', () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    notifyUnauthorized('/api/v1/auth/login');
    expect(handler).not.toHaveBeenCalled();
  });
  it('does nothing when no handler is registered', () => {
    expect(() => notifyUnauthorized('/api/v1/documents')).not.toThrow();
  });
});
