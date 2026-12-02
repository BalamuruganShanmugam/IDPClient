import { describe, expect, it } from 'vitest';
import { actionLabel, allowedActions, changeType, choiceOf, newDraft, normalize, parseSenders, pollOptions, providerRoute, requiresImportedFolder, toRequest, validateDraft } from './emailSourceRules';

describe('email source rules (S-009C)', () => {
  it('offers only valid after-import actions for each type and unread setting (AC-UI-03)', () => {
    expect(allowedActions('Gmail', true)).toEqual(['MarkReadAndArchive', 'MarkRead', 'Archive', 'MoveToTrash']);
    expect(allowedActions('Gmail', false)).toEqual(['Archive', 'MoveToTrash']);
    expect(allowedActions('Microsoft365', true)).toEqual(['MarkReadAndMove', 'MarkRead', 'Move', 'MoveToDeletedItems']);
    expect(allowedActions('Microsoft365', false)).toEqual(['Move', 'MoveToDeletedItems']);
  });

  it('switches to the first valid action when unread is turned off', () => {
    const draft = normalize({ ...newDraft('Gmail'), onlyUnread: false });
    expect(draft.afterImport).toBe('Archive');
    const kept = normalize({ ...newDraft('Microsoft365'), afterImport: 'MoveToDeletedItems', onlyUnread: false });
    expect(kept.afterImport).toBe('MoveToDeletedItems');
  });

  it('needs the imported folder only for move actions (AC-UI-04)', () => {
    expect(requiresImportedFolder('MarkReadAndMove')).toBe(true);
    expect(requiresImportedFolder('Move')).toBe(true);
    expect(requiresImportedFolder('MarkRead')).toBe(false);
    expect(requiresImportedFolder('Archive')).toBe(false);
    expect(toRequest({ ...newDraft('Microsoft365'), afterImport: 'MarkRead' }).importedFolder).toBeNull();
  });

  it('requires a name and a signed-in account (AC-UI-05)', () => {
    const errors = validateDraft(newDraft('Gmail'));
    expect(errors.name).toBe('Enter a name.');
    expect(errors.account).toBe('Sign in first.');
    expect(errors.mailboxAddress).toBeUndefined();
  });

  it('requires a Microsoft 365 mailbox and distinct failure folder', () => {
    const errors = validateDraft({ ...newDraft('Microsoft365'), name: 'AP', account: 'ap@contoso.com', mailboxAddress: 'nope', failedFolder: 'processed' });
    expect(errors.mailboxAddress).toBeDefined();
    expect(errors.failedFolder).toBe('Use different folders for imported and failed emails.');
    expect(validateDraft({ ...newDraft('Gmail'), name: 'PO', account: 'po@example.com', failedFolder: '' }).failedFolder).toBe('Enter the label for emails that fail.');
  });

  it('accepts a complete source', () => {
    expect(validateDraft({ ...newDraft('Microsoft365'), name: 'AP', account: 'ap@contoso.com', mailboxAddress: 'invoices@contoso.com' })).toEqual({});
  });

  it('changing type resets provider fields but keeps name and filters', () => {
    const changed = changeType({ ...newDraft('Microsoft365'), name: 'AP', account: 'ap@contoso.com', subjectContains: 'Invoice' }, 'Gmail');
    expect(changed).toMatchObject({ type: 'Gmail', name: 'AP', subjectContains: 'Invoice', account: '', failedFolder: 'Bold IDP - Failed', afterImport: 'MarkReadAndArchive' });
  });

  it('splits sender lists and drops duplicates', () => {
    expect(parseSenders(' *@a.com, b@c.com ,, B@C.com')).toEqual(['*@a.com', 'b@c.com']);
  });

  it('generic IMAP offers mark, move and delete actions and 1/5/15/60 minute intervals', () => {
    expect(allowedActions('Imap', true)).toEqual(['MarkReadAndMove', 'MarkRead', 'Move', 'Delete']);
    expect(allowedActions('Imap', false)).toEqual(['Move', 'Delete']);
    expect(pollOptions('Imap')).toEqual([1, 5, 15, 60]);
    expect(pollOptions('Gmail')).toEqual([5, 15, 60]);
  });

  it('IMAP drafts default to port 993, INBOX and Processed/Failed folders', () => {
    expect(newDraft('Imap')).toMatchObject({ imapPort: '993', folder: 'INBOX', importedFolder: 'Processed', failedFolder: 'Failed', afterImport: 'MarkReadAndMove', pollIntervalMinutes: 5 });
  });

  it('validates the IMAP server, port, username and password', () => {
    const errors = validateDraft({ ...newDraft('Imap'), name: 'IMAP' });
    expect(errors).toMatchObject({ account: 'Enter the username.', imapHost: 'Enter the IMAP server.', password: 'Enter the password.' });
    expect(validateDraft({ ...newDraft('Imap'), name: 'x', account: 'u', imapHost: 'bad host!', password: 'p' }).imapHost).toBeDefined();
    expect(validateDraft({ ...newDraft('Imap'), name: 'x', account: 'u', imapHost: 'imap.example.com', imapPort: '70000', password: 'p' }).imapPort).toBeDefined();
    expect(validateDraft({ ...newDraft('Imap'), name: 'x', account: 'u', imapHost: 'imap.example.com', imapPort: '0', password: 'p' }).imapPort).toBeDefined();
    const valid = { ...newDraft('Imap'), name: 'x', account: 'u', imapHost: 'imap.example.com', password: 'p' };
    expect(validateDraft(valid)).toEqual({});
    expect(validateDraft({ ...valid, password: '', passwordSaved: true })).toEqual({});
  });

  it('builds the IMAP request without a connection and with the password', () => {
    const valid = { ...newDraft('Imap'), name: 'x', account: 'u', imapHost: ' imap.example.com ', password: 'secret' };
    expect(toRequest(valid)).toMatchObject({ type: 'Imap', connectionId: null, imapHost: 'imap.example.com', imapPort: 993, password: 'secret', mailboxAddress: null, folder: 'INBOX' });
    expect(toRequest({ ...valid, password: '' })).toMatchObject({ password: null });
  });

  it('switching to IMAP resets provider fields', () => {
    const imap = changeType({ ...newDraft('Microsoft365'), name: 'n', account: 'a@b.com' }, 'Imap');
    expect(imap).toMatchObject({ type: 'Imap', account: '', folder: 'INBOX', afterImport: 'MarkReadAndMove' });
    expect(choiceOf('Imap')).toBe('Imap');
  });

  it('routes sign-in to the provider for each OAuth type', () => {
    expect(providerRoute('Microsoft365')).toBe('microsoft');
    expect(providerRoute('Gmail')).toBe('google');
  });

  it('allows only Leave in mailbox for read-only Microsoft 365 and keeps the own mailbox', () => {
    expect(allowedActions('Microsoft365', true, true)).toEqual(['LeaveInMailbox']);
    expect(allowedActions('Gmail', true, true)).toEqual(['MarkReadAndArchive', 'MarkRead', 'Archive', 'MoveToTrash']);
    const draft = normalize({ ...newDraft('Microsoft365'), name: 'x', account: 'me@contoso.example', mailboxAddress: 'shared@contoso.example' }, true);
    expect(draft).toMatchObject({ afterImport: 'LeaveInMailbox', mailboxAddress: 'me@contoso.example' });
    expect(validateDraft({ ...draft, failedFolder: '' }, true)).toEqual({});
  });
});
