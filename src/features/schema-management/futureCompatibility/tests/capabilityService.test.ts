import { describe, expect, it } from 'vitest';
import { getCapabilityNotice, getCapabilityState, isCapabilityAvailable } from '../capabilityService';

describe('capabilityService', () => {
  it('keeps future compatibility capabilities unavailable by default', () => {
    expect(isCapabilityAvailable('versionHistory')).toBe(false);
    expect(getCapabilityState('versionHistory')).toMatchObject({ name: 'versionHistory', available: false });
  });

  it('exposes a not yet available notice for reserved capabilities', () => {
    expect(getCapabilityNotice('versionHistory')).toEqual({ label: 'Capability Notice', message: 'Version History is not yet available.' });
  });
});
