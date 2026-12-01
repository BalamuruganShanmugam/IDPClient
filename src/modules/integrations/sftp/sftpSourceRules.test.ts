import { describe, expect, it } from 'vitest';
import {
  connectionSignature, fingerprintError, hostError, keyFileError, newSftpDraft, normaliseRemotePath, portError, remotePathError, toSftpRequest, validateSftpDraft,
  type SftpSourceDraft,
} from './sftpSourceRules';

const valid = (over: Partial<SftpSourceDraft> = {}): SftpSourceDraft => ({
  ...newSftpDraft(), name: 'Vendor invoices', host: 'sftp.company.com', username: 'vendor_user', password: 's3cret', ...over,
});

describe('SFTP source rules (S-009F)', () => {
  it('starts with the SRS defaults', () => {
    expect(newSftpDraft()).toMatchObject({ port: '22', sourceFolder: '/incoming', afterImport: 'Move', processedFolder: '/processed', failedFolder: '/failed', pollIntervalMinutes: 5 });
  });

  it('accepts host names and IPs, refuses schemes and junk', () => {
    expect(hostError('sftp.company.com')).toBeUndefined();
    expect(hostError('10.0.0.5')).toBeUndefined();
    expect(hostError('fe80::1')).toBeUndefined();
    expect(hostError('sftp://sftp.company.com')).toMatch(/without sftp/);
    expect(hostError('')).toMatch(/host name/);
    expect(hostError('bad host!')).toMatch(/valid host/);
  });

  it('limits the port to 1..65535', () => {
    expect(portError('22')).toBeUndefined();
    expect(portError('0')).toBeDefined();
    expect(portError('65536')).toBeDefined();
    expect(portError('2a')).toBeDefined();
  });

  it('normalises and checks remote paths', () => {
    expect(normaliseRemotePath(' /incoming/ ')).toBe('/incoming');
    expect(normaliseRemotePath('/')).toBe('/');
    expect(remotePathError('incoming', true)).toMatch(/Start the path/);
    expect(remotePathError('/a/../b', true)).toMatch(/\.\./);
    expect(remotePathError('', false)).toBeUndefined();
    expect(remotePathError('', true)).toBeDefined();
  });

  it('accepts SHA256 and MD5 fingerprints and an empty one (not verified)', () => {
    expect(fingerprintError('')).toBeUndefined();
    expect(fingerprintError('SHA256:AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg')).toBeUndefined();
    expect(fingerprintError('16:27:ac:a5:76:28:2d:36:63:1b:56:4d:eb:df:a6:48')).toBeUndefined();
    expect(fingerprintError('not-a-key')).toBeDefined();
  });

  it('checks key file size and extension', () => {
    expect(keyFileError({ name: 'id_ed25519', size: 400 })).toBeUndefined();
    expect(keyFileError({ name: 'vendor.PPK', size: 1400 })).toBeUndefined();
    expect(keyFileError({ name: 'key.txt', size: 400 })).toMatch(/\.pem/);
    expect(keyFileError({ name: 'big.pem', size: 17 * 1024 })).toMatch(/16 KB/);
  });

  it('requires credentials for the chosen method unless already saved', () => {
    expect(validateSftpDraft(valid({ password: undefined })).password).toBeDefined();
    expect(validateSftpDraft(valid({ password: undefined }), { hasPassword: true, hasPrivateKey: false }).password).toBeUndefined();
    expect(validateSftpDraft(valid({ authMethod: 'PrivateKey' })).privateKey).toBeDefined();
    expect(validateSftpDraft(valid({ authMethod: 'PasswordAndKey', privateKey: 'KEY' }))).toEqual({});
  });

  it('requires the processed folder only for Move and keeps the three folders apart', () => {
    expect(validateSftpDraft(valid({ processedFolder: '' })).processedFolder).toBeDefined();
    expect(validateSftpDraft(valid({ afterImport: 'Delete', processedFolder: '' })).processedFolder).toBeUndefined();
    expect(validateSftpDraft(valid({ processedFolder: '/incoming/' })).processedFolder).toMatch(/source folder/);
    expect(validateSftpDraft(valid({ failedFolder: '/processed' })).failedFolder).toMatch(/different folders/);
    expect(validateSftpDraft(valid({ failedFolder: '' })).failedFolder).toBeUndefined();
  });

  it('validates name length', () => {
    expect(validateSftpDraft(valid({ name: 'ab' })).name).toBeDefined();
    expect(validateSftpDraft(valid({ name: 'x'.repeat(101) })).name).toBeDefined();
  });

  it('builds the request without untyped secrets and without the processed folder unless moving', () => {
    const body = toSftpRequest(valid({ password: undefined, afterImport: 'Leave', failedFolder: '' }));
    expect(body).toMatchObject({ port: 22, password: null, privateKey: null, processedFolder: null, failedFolder: null, hostKeyFingerprint: null, afterImport: 'Leave' });
    const keyBody = toSftpRequest(valid({ authMethod: 'PrivateKey', password: 'ignored', privateKey: 'KEY', passphrase: 'pp' }), 'id1');
    expect(keyBody).toMatchObject({ id: 'id1', password: null, privateKey: 'KEY', privateKeyPassphrase: 'pp' });
  });

  it('changes the connection signature when a tested field changes, not for the name', () => {
    const a = valid();
    expect(connectionSignature({ ...a, name: 'Other' })).toBe(connectionSignature(a));
    expect(connectionSignature({ ...a, host: 'other.host' })).not.toBe(connectionSignature(a));
  });
});
