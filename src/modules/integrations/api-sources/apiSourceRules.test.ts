import { describe, expect, it } from 'vitest';
import { fullEndpoint, ipLines, isValidIpEntry, newApiSourceDraft, toCreateRequest, validateApiSourceDraft } from './apiSourceRules';

describe('apiSourceRules', () => {
  it('validates name, size and IP entries', () => {
    const errors = validateApiSourceDraft({ ...newApiSourceDraft(), name: 'ab', maxFileSizeMb: '0', allowedIpRanges: '10.0.0.0/8\nbad-ip' });
    expect(errors.name).toBe('Enter 3 to 100 characters.');
    expect(errors.maxFileSizeMb).toBe('Enter a whole number from 1 to 100.');
    expect(errors.allowedIpRanges).toBe('Not a valid address or range: bad-ip');
  });

  it('rejects a duplicate name regardless of case', () => {
    const errors = validateApiSourceDraft({ ...newApiSourceDraft(), name: 'AP Invoice API' }, ['ap invoice api']);
    expect(errors.name).toBe('Another source already uses this name.');
  });

  it('accepts a complete draft', () => {
    expect(validateApiSourceDraft({ ...newApiSourceDraft(), name: 'AP Invoice API', allowedIpRanges: '203.0.113.0/24\n2001:db8::/32' })).toEqual({});
  });

  it.each([
    ['203.0.113.0/24', true],
    ['198.51.100.17', true],
    ['2001:db8::/32', true],
    ['300.1.1.1', false],
    ['10.0.0.0/33', false],
    ['1::2::3', false],
  ])('isValidIpEntry(%s) is %s', (value, ok) => {
    expect(isValidIpEntry(value)).toBe(ok);
  });

  it('splits IP lines and builds the create request', () => {
    expect(ipLines('a\n, b ,\n')).toEqual(['a', 'b']);
    expect(toCreateRequest({ name: ' AP ', description: ' d ', signingEnabled: true, maxFileSizeMb: '25', allowedIpRanges: '1.2.3.4\n\n 5.6.7.8 ' }))
      .toEqual({ name: 'AP', description: 'd', maxFileSizeMb: 25, allowedIpRanges: ['1.2.3.4', '5.6.7.8'], signingEnabled: true });
  });

  it('builds the endpoint from the public base URL or the page origin', () => {
    expect(fullEndpoint('/api/v1/inbound/src_x', 'https://idp.company.com/')).toBe('https://idp.company.com/api/v1/inbound/src_x');
    expect(fullEndpoint('/p', '')).toBe(`${window.location.origin}/p`);
  });
});
