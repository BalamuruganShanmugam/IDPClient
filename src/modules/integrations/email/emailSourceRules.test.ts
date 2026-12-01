import { describe, expect, it } from 'vitest';
import { actionLabel, allowedActions, changeType, choiceOf, newDraft, normalize, parseSenders, providerRoute, requiresImportedFolder, toRequest, validateDraft } from './emailSourceRules';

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

  it('IMAP offers the same actions as Gmail (S-009C v1.2)', () => {
    for (const type of ['ImapOutlook', 'ImapGmail'] as const) {
      expect(allowedActions(type, true)).toEqual(allowedActions('Gmail', true));
      expect(allowedActions(type, false)).toEqual(['Archive', 'MoveToTrash']);
    }
  });

  it('IMAP drafts start like Gmail drafts', () => {
    expect(newDraft('ImapOutlook')).toMatchObject({ onlyUnread: true, afterImport: 'MarkReadAndArchive', folder: 'Inbox' });
    const valid = { ...newDraft('ImapGmail'), name: 'IMAP', account: 'ap@example.com' };
    expect(validateDraft(valid)).toEqual({});
    expect(toRequest(valid)).toMatchObject({ type: 'ImapGmail', mailboxAddress: null, onlyUnread: true, afterImport: 'MarkReadAndArchive', importedFolder: null });
  });

  it('switching between IMAP providers keeps the unread choice', () => {
    const outlook = { ...newDraft('ImapOutlook'), name: 'IMAP', account: 'ap@contoso.com', onlyUnread: true };
    expect(changeType(outlook, 'ImapGmail')).toMatchObject({ type: 'ImapGmail', account: '', onlyUnread: true, afterImport: 'MarkReadAndArchive' });
    expect(changeType(outlook, 'Microsoft365')).toMatchObject({ type: 'Microsoft365', onlyUnread: true, afterImport: 'MarkReadAndMove' });
    expect(changeType(newDraft('Microsoft365'), 'ImapOutlook')).toMatchObject({ onlyUnread: true, afterImport: 'MarkReadAndArchive' });
    expect(choiceOf('ImapGmail')).toBe('Imap');
    expect(choiceOf('Gmail')).toBe('Gmail');
  });

  it('routes sign-in to the provider for each type', () => {
    expect(providerRoute('Microsoft365')).toBe('microsoft');
    expect(providerRoute('Gmail')).toBe('google');
    expect(providerRoute('ImapOutlook')).toBe('imap-microsoft');
    expect(providerRoute('ImapGmail')).toBe('imap-google');
  });

  it('allows only Leave in mailbox for read-only Microsoft 365 and keeps the own mailbox', () => {
    expect(allowedActions('Microsoft365', true, true)).toEqual(['LeaveInMailbox']);
    expect(allowedActions('Gmail', true, true)).toEqual(['MarkReadAndArchive', 'MarkRead', 'Archive', 'MoveToTrash']);
    const draft = normalize({ ...newDraft('Microsoft365'), name: 'x', account: 'me@contoso.example', mailboxAddress: 'shared@contoso.example' }, true);
    expect(draft).toMatchObject({ afterImport: 'LeaveInMailbox', mailboxAddress: 'me@contoso.example' });
    expect(validateDraft({ ...draft, failedFolder: '' }, true)).toEqual({});
  });
});
