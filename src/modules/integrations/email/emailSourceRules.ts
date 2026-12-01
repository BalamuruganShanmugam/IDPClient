// S-009C §3: the same after-import table as the server (EmailIntakeRules.AllowedActions). The server stays the authority.

export type EmailSourceType = 'Microsoft365' | 'Gmail' | 'ImapOutlook' | 'ImapGmail';

/** IMAP sources: Outlook or Gmail over IMAP (port 993, SSL/TLS) with OAuth sign-in. */
export type ImapProvider = 'ImapOutlook' | 'ImapGmail';

export const isImap = (type: string): type is ImapProvider => type === 'ImapOutlook' || type === 'ImapGmail';

/** Server, port and security are fixed per IMAP provider; the user only picks the provider and signs in. */
export const IMAP_PROVIDERS: ReadonlyArray<{ value: ImapProvider; label: string; host: string; signIn: string }> = [
  { value: 'ImapOutlook', label: 'Outlook', host: 'outlook.office365.com', signIn: 'Sign in with Microsoft' },
  { value: 'ImapGmail', label: 'Gmail', host: 'imap.gmail.com', signIn: 'Sign in with Google' },
];

export const IMAP_PORT = 993;

export const imapProvider = (type: EmailSourceType) => IMAP_PROVIDERS.find((p) => p.value === type);

export type AfterImportAction =
  | 'MarkReadAndMove' | 'MarkRead' | 'Move' | 'MoveToDeletedItems'
  | 'MarkReadAndArchive' | 'Archive' | 'MoveToTrash'
  | 'LeaveInMailbox';

export const SOURCE_TYPES: ReadonlyArray<{ value: EmailSourceType; label: string; description: string }> = [
  { value: 'Microsoft365', label: 'Microsoft 365 (Outlook)', description: 'A user or shared mailbox in Exchange Online, read through Microsoft Graph.' },
  { value: 'Gmail', label: 'Gmail / Google Workspace', description: 'A Gmail mailbox accessed through the Gmail API.' },
  { value: 'ImapOutlook', label: 'IMAP (Outlook)', description: 'An Outlook mailbox read over IMAP with Microsoft sign-in.' },
  { value: 'ImapGmail', label: 'IMAP (Gmail)', description: 'A Gmail mailbox read over IMAP with Google sign-in.' },
];

/** Cards in the Add dialog. The IMAP card covers both IMAP types; the provider is chosen inside the card's section. */
export const SOURCE_CHOICES: ReadonlyArray<{ value: 'Microsoft365' | 'Gmail' | 'Imap'; label: string; description: string }> = [
  { value: 'Microsoft365', label: 'Microsoft 365 (Outlook)', description: 'A user or shared mailbox in Exchange Online, read through Microsoft Graph.' },
  { value: 'Gmail', label: 'Gmail / Google Workspace', description: 'A Gmail mailbox accessed through the Gmail API.' },
  { value: 'Imap', label: 'IMAP', description: 'An Outlook or Gmail mailbox read over IMAP with OAuth sign-in.' },
];

/** Card value of a type: both IMAP types belong to the IMAP card. */
export const choiceOf = (type: EmailSourceType) => (isImap(type) ? 'Imap' : type);

export const ACTION_LABELS: Record<AfterImportAction, string> = {
  MarkReadAndMove: 'Mark as read and move to a folder',
  MarkRead: 'Mark as read',
  Move: 'Move to a folder',
  MoveToDeletedItems: 'Move to Deleted Items',
  MarkReadAndArchive: 'Mark as read and archive',
  Archive: 'Archive',
  MoveToTrash: 'Move to Trash',
  LeaveInMailbox: 'Leave in mailbox (read-only access)',
};

const ACTIONS: Record<EmailSourceType, { unread: AfterImportAction[]; all: AfterImportAction[] }> = {
  Microsoft365: { unread: ['MarkReadAndMove', 'MarkRead', 'Move', 'MoveToDeletedItems'], all: ['Move', 'MoveToDeletedItems'] },
  Gmail: { unread: ['MarkReadAndArchive', 'MarkRead', 'Archive', 'MoveToTrash'], all: ['Archive', 'MoveToTrash'] },
  // IMAP sources offer the same actions as Gmail.
  ImapOutlook: { unread: ['MarkReadAndArchive', 'MarkRead', 'Archive', 'MoveToTrash'], all: ['Archive', 'MoveToTrash'] },
  ImapGmail: { unread: ['MarkReadAndArchive', 'MarkRead', 'Archive', 'MoveToTrash'], all: ['Archive', 'MoveToTrash'] },
};

export const RETRY_OPTIONS = [1, 3, 5] as const;
export const POLL_OPTIONS = [5, 15, 60] as const;

export const typeLabel = (type: string) => SOURCE_TYPES.find((t) => t.value === type)?.label ?? type;
export const actionLabel = (action: string, type?: string) => {
  return ACTION_LABELS[action as AfterImportAction] ?? action;
};
export const pollLabel = (minutes: number) => (minutes === 60 ? '1 hour' : `${minutes} minutes`);

/**
 * Valid after-import actions for the type and unread setting, default first. Invalid options are never shown.
 * `readOnly`: the server grants Microsoft 365 read-only access (testing), so emails can only be left in the mailbox.
 */
export function allowedActions(type: EmailSourceType, onlyUnread: boolean, readOnly = false): AfterImportAction[] {
  if (readOnly && type === 'Microsoft365') return ['LeaveInMailbox'];
  return onlyUnread ? ACTIONS[type].unread : ACTIONS[type].all;
}

/** True when the action moves the email to the imported folder (Microsoft 365 and IMAP). */
export function requiresImportedFolder(action: string) {
  return action === 'MarkReadAndMove' || action === 'Move';
}

export const defaultFailedFolder = (type: EmailSourceType) => (type === 'Gmail' ? 'Bold IDP - Failed' : 'Failed');

/** Folder imported emails are moved to by default (types whose default action moves the email). */
export const defaultImportedFolder = (type: EmailSourceType) => (type === 'Gmail' ? '' : 'Processed');

export type EmailSourceDraft = {
  name: string;
  type: EmailSourceType;
  account: string;
  /** Live mode: connection returned by the sign-in popup. Empty with simulated sign-in. */
  connectionId: string;
  mailboxAddress: string;
  folder: string;
  allowedSenders: string;
  subjectContains: string;
  onlyUnread: boolean;
  ignoreInlineImages: boolean;
  afterImport: AfterImportAction;
  importedFolder: string;
  failedFolder: string;
  maxRetries: number;
  pollIntervalMinutes: number;
  enabled: boolean;
};

export function newDraft(type: EmailSourceType = 'Microsoft365'): EmailSourceDraft {
  const onlyUnread = true;
  return {
    name: '', type, account: '', connectionId: '', mailboxAddress: '', folder: 'Inbox', allowedSenders: '', subjectContains: '',
    onlyUnread, ignoreInlineImages: true, afterImport: allowedActions(type, onlyUnread)[0],
    importedFolder: defaultImportedFolder(type), failedFolder: defaultFailedFolder(type),
    maxRetries: 3, pollIntervalMinutes: 5, enabled: true,
  };
}

/** Switching type resets what belongs to the old provider; name, filters and schedule are kept. */
export function changeType(draft: EmailSourceDraft, type: EmailSourceType): EmailSourceDraft {
  if (draft.type === type) return draft;
  const onlyUnread = draft.onlyUnread;
  return normalize({
    ...draft, type, account: '', connectionId: '', mailboxAddress: '', folder: 'Inbox', onlyUnread,
    importedFolder: defaultImportedFolder(type), failedFolder: defaultFailedFolder(type),
    afterImport: allowedActions(type, onlyUnread)[0],
  });
}

/** Keeps the after-import action valid after the unread setting or type changes. Read-only Microsoft 365 watches the signed-in mailbox. */
export function normalize(draft: EmailSourceDraft, readOnly = false): EmailSourceDraft {
  const valid = allowedActions(draft.type, draft.onlyUnread, readOnly);
  let next = valid.includes(draft.afterImport) ? draft : { ...draft, afterImport: valid[0] };
  if (readOnly && next.type === 'Microsoft365' && next.account && next.mailboxAddress !== next.account) next = { ...next, mailboxAddress: next.account };
  return next;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Client-side checks that mirror the server (S-009C §2). Returns field -> message. */
export function validateDraft(draft: EmailSourceDraft, readOnly = false): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Enter a name.';
  else if (name.length > 100) errors.name = 'Use 100 characters or fewer.';
  if (!draft.account.trim()) errors.account = 'Sign in first.';
  if (draft.type === 'Microsoft365' && !EMAIL.test(draft.mailboxAddress.trim())) errors.mailboxAddress = 'Enter a valid mailbox address.';
  if (!allowedActions(draft.type, draft.onlyUnread, readOnly).includes(draft.afterImport)) errors.afterImport = 'Choose an available action.';
  if (draft.afterImport === 'LeaveInMailbox') return errors; // nothing is created or moved in the mailbox
  const needsImported = requiresImportedFolder(draft.afterImport);
  if (needsImported && !draft.importedFolder.trim()) errors.importedFolder = 'Enter the folder for imported emails.';
  const failed = draft.failedFolder.trim();
  if (!failed) errors.failedFolder = draft.type === 'Gmail' ? 'Enter the label for emails that fail.' : 'Enter the folder for emails that fail.';
  else if (failed.toLowerCase() === draft.folder.trim().toLowerCase()) errors.failedFolder = 'Use a different folder from the one being watched.';
  else if (needsImported && failed.toLowerCase() === draft.importedFolder.trim().toLowerCase()) errors.failedFolder = 'Use different folders for imported and failed emails.';
  return errors;
}

export function parseSenders(value: string): string[] {
  const seen = new Set<string>();
  return value.split(',').map((s) => s.trim()).filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
}

/** Body for POST/PUT /email-sources and POST /email-sources/test. */
export function toRequest(draft: EmailSourceDraft) {
  return {
    name: draft.name.trim(),
    type: draft.type,
    account: draft.account.trim(),
    connectionId: draft.connectionId || null,
    mailboxAddress: draft.type === 'Microsoft365' ? draft.mailboxAddress.trim() : null,
    folder: draft.folder.trim() || 'Inbox',
    allowedSenders: parseSenders(draft.allowedSenders),
    subjectContains: draft.subjectContains.trim() || null,
    onlyUnread: draft.onlyUnread,
    ignoreInlineImages: draft.ignoreInlineImages,
    afterImport: draft.afterImport,
    importedFolder: requiresImportedFolder(draft.afterImport) ? draft.importedFolder.trim() : null,
    failedFolder: draft.failedFolder.trim(),
    maxRetries: draft.maxRetries,
    pollIntervalMinutes: draft.pollIntervalMinutes,
    enabled: draft.enabled,
  };
}

/** Route segment of the sign-in provider on the server. */
const PROVIDER_ROUTES: Record<EmailSourceType, string> = { Microsoft365: 'microsoft', Gmail: 'google', ImapOutlook: 'imap-microsoft', ImapGmail: 'imap-google' };

export const providerRoute = (type: EmailSourceType) => PROVIDER_ROUTES[type] ?? 'microsoft';
