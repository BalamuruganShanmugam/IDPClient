import { describe, expect, it } from 'vitest';
import {
  buildSourcePayload,
  DEFAULT_EMAIL_CONFIG,
  parseEmailConfig,
  parseList,
  recentItems,
  switchProvider,
  totalsForLastDay,
  validateAll,
  validateStep,
  type EmailIntakeRun,
  type EmailSourceConfig,
} from '../email/emailSourceTypes';

const valid: EmailSourceConfig = {
  ...DEFAULT_EMAIL_CONFIG,
  directoryTenantId: '7f0c3f3e-3d1b-4a7e-9a52-2d7d3f0f6b11',
  clientId: '0b9d2a44-1c55-4c43-8a9b-6f1d1f6a2c22',
  secretVariableName: 'EMAIL_M365_SECRET',
  mailbox: 'invoices@contoso.com',
  importedFolderId: 'folder-imported',
};

function run(partial: Partial<EmailIntakeRun>): EmailIntakeRun {
  return {
    id: 'r', sourceId: 's', trigger: 'Scheduled', status: 'Completed', startedAtUtc: null, completedAtUtc: null,
    emailsRead: 0, documentsCreated: 0, emailsSkipped: 0, emailsFailed: 0, errorMessage: null, items: [], ...partial,
  };
}

describe('email source settings', () => {
  it('accepts a complete Microsoft 365 setup', () => {
    expect(validateAll(valid, 'AP inbox')).toEqual([]);
  });

  it('blocks step 1 on bad ids, a pasted secret and a bad mailbox', () => {
    const errors = validateStep(1, { ...valid, directoryTenantId: 'contoso', clientId: '', secretVariableName: 'abc~123.secret', mailbox: 'nope' }, '');
    expect(errors).toHaveLength(5);
    expect(errors.join(' ')).toContain('not the secret itself');
  });

  it('requires a destination folder when moving imported emails', () => {
    expect(validateStep(4, { ...valid, importedFolderId: '' }, 'x')).toEqual(['Choose the folder that imported emails are moved to.']);
    expect(validateStep(4, { ...valid, importedFolderId: '', afterImport: 'MarkRead' }, 'x')).toEqual([]);
    expect(validateStep(4, { ...valid, folderId: 'abc', importedFolderId: 'ABC' }, 'x')[0]).toContain('different');
  });

  it('checks schedule and filter ranges', () => {
    expect(validateStep(2, { ...valid, pollMinutes: 0, maxEmailsPerRun: 500 }, 'x')).toHaveLength(2);
    expect(validateStep(3, { ...valid, fileTypes: [], maxFileSizeMb: 0 }, 'x')).toHaveLength(2);
  });

  it('parses list fields from text', () => {
    expect(parseList(' @vendor.com\nbilling@x.com, @VENDOR.com;;')).toEqual(['@vendor.com', 'billing@x.com']);
  });

  it('reads saved JSON over the defaults and survives bad JSON', () => {
    expect(parseEmailConfig('{"mailbox":"ap@x.com","pollMinutes":15}')).toMatchObject({ mailbox: 'ap@x.com', pollMinutes: 15, folderName: 'Inbox' });
    expect(parseEmailConfig('{bad')).toEqual(DEFAULT_EMAIL_CONFIG);
    expect(parseEmailConfig(null)).toEqual(DEFAULT_EMAIL_CONFIG);
  });

  it('builds the integration source payload with the secret as a variable name only', () => {
    const payload = buildSourcePayload({ ...valid, mailbox: '  invoices@contoso.com ' }, ' AP inbox ');
    expect(payload).toMatchObject({ name: 'AP inbox', sourceType: 'Email', authMethod: 'OAuth2', credentialRef: 'EnvironmentVariable', credentialPath: 'EMAIL_M365_SECRET' });
    expect(JSON.parse(payload.configurationJson)).toMatchObject({ mailbox: 'invoices@contoso.com', afterImport: 'MarkReadAndMove' });
  });
});

describe('Google Workspace settings', () => {
  const gmail: EmailSourceConfig = {
    ...DEFAULT_EMAIL_CONFIG,
    provider: 'GoogleWorkspace',
    secretVariableName: 'GMAIL_SA_JSON',
    mailbox: 'invoices@contoso.com',
    importedFolderId: 'new:Bold IDP/Imported',
  };

  it('needs no tenant or client id', () => {
    expect(validateAll(gmail, 'AP Gmail')).toEqual([]);
  });

  it('names the key variable in its errors', () => {
    expect(validateStep(1, { ...gmail, secretVariableName: '' }, 'x')).toEqual(['Service account key variable name is required.']);
  });

  it('uses label wording and INBOX for the move check', () => {
    expect(validateStep(4, { ...gmail, importedFolderId: '' }, 'x')).toEqual(['Choose the label for imported emails.']);
    expect(validateStep(4, { ...gmail, importedFolderId: 'INBOX' }, 'x')[0]).toContain('label being read');
  });

  it('resets provider-specific settings when switching provider', () => {
    const switched = switchProvider({ ...valid, folderId: 'm365-folder', failedFolderId: 'm365-failed' }, 'GoogleWorkspace');
    expect(switched).toMatchObject({
      provider: 'GoogleWorkspace',
      directoryTenantId: '',
      clientId: '',
      secretVariableName: '',
      folderId: '',
      folderName: 'INBOX',
      importedFolderId: 'new:Bold IDP/Imported',
      failedFolderId: '',
      mailbox: 'invoices@contoso.com',
    });
    expect(switchProvider(switched, 'GoogleWorkspace')).toBe(switched);
  });

  it('saves Gmail sources as service-account sources', () => {
    const payload = buildSourcePayload(gmail, 'AP Gmail');
    expect(payload).toMatchObject({ authMethod: 'ServiceAccount', credentialPath: 'GMAIL_SA_JSON' });
    expect(payload.notes).toContain('gmail.googleapis.com');
    expect(JSON.parse(payload.configurationJson)).toMatchObject({ provider: 'GoogleWorkspace' });
  });
});

describe('email activity helpers', () => {
  const now = new Date('2026-11-18T12:00:00Z');

  it('totals only runs from the last 24 hours', () => {
    const runs = [
      run({ startedAtUtc: '2026-11-18T10:00:00Z', emailsRead: 3, documentsCreated: 4, emailsSkipped: 1 }),
      run({ startedAtUtc: '2026-11-18T11:00:00Z', emailsRead: 2, emailsFailed: 1 }),
      run({ startedAtUtc: '2026-11-16T11:00:00Z', emailsRead: 9, documentsCreated: 9 }),
    ];
    expect(totalsForLastDay(runs, now)).toEqual({ emailsRead: 5, documentsCreated: 4, emailsSkipped: 1, emailsFailed: 1 });
  });

  it('lists emails newest first across runs', () => {
    const item = (id: string, at: string) => ({ messageId: id, receivedAtUtc: at, from: '', subject: '', attachments: [], documentIds: [], outcome: 'Imported' as const, detail: '' });
    const runs = [run({ items: [item('a', '2026-11-18T09:00:00Z')] }), run({ items: [item('b', '2026-11-18T10:00:00Z'), item('c', '2026-11-18T08:00:00Z')] })];
    expect(recentItems(runs).map((i) => i.messageId)).toEqual(['b', 'a', 'c']);
    expect(recentItems(runs, 1)).toHaveLength(1);
  });
});
