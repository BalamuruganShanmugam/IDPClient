import { describe, expect, it } from 'vitest';
import { sourceLabel } from './documentSources';

describe('sourceLabel', () => {
  it('names the intake channels the way Analytics does', () => {
    expect(sourceLabel('bold-idp-web')).toBe('Web upload');
    expect(sourceLabel('web')).toBe('Web upload');
    expect(sourceLabel('Upload')).toBe('Web upload');
    expect(sourceLabel('EmailInbox')).toBe('Email');
    expect(sourceLabel('Email')).toBe('Email');
    expect(sourceLabel('Folder')).toBe('Folder');
    expect(sourceLabel('api')).toBe('API');
    expect(sourceLabel('sftp-erp')).toBe('SFTP');
  });

  it('shows Unknown for a missing source and keeps any other value as it is', () => {
    expect(sourceLabel(undefined)).toBe('Unknown');
    expect(sourceLabel('  ')).toBe('Unknown');
    expect(sourceLabel('Partner portal')).toBe('Partner portal');
  });
});
