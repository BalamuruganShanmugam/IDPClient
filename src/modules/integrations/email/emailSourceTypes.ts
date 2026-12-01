/**
 * Email inbox source settings. Mirrors the server's EmailSourceConfig
 * (bold-idp-server: BoldIdp.Application/EmailIntake/EmailSourceConfig.cs), sent as camelCase JSON.
 */

export type MailProvider = 'Microsoft365' | 'GoogleWorkspace';
export type MailReadMode = 'UnreadOnly' | 'NotImported';
export type MailStartFrom = 'NewOnly' | 'Last7Days' | 'Last30Days';
export type MailAfterImport = 'MarkReadAndMove' | 'MarkRead' | 'Delete';

export interface EmailSourceConfig {
  provider: MailProvider;
  directoryTenantId: string;
  clientId: string;
  secretVariableName: string;
  mailbox: string;
  folderId: string;
  folderName: string;
  readMode: MailReadMode;
  pollMinutes: number;
  maxEmailsPerRun: number;
  startFrom: MailStartFrom;
  allowedSenders: string[];
  blockedSenders: string[];
  subjectKeywords: string[];
  fileTypes: string[];
  maxFileSizeMb: number;
  skipInlineImagesUnderKb: number;
  afterImport: MailAfterImport;
  importedFolderId: string;
  importedFolderName: string;
  failedFolderId: string;
  failedFolderName: string;
  documentType: string;
}

export interface MailboxFolder {
  id: string;
  displayName: string;
  path: string;
  unreadCount: number;
  totalCount: number;
}

export interface MailboxTestCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface MailboxTestResult {
  success: boolean;
  result: string;
  message: string;
  checks: MailboxTestCheck[];
  matchingMessages: number | null;
}

export type EmailIntakeOutcome = 'Imported' | 'Skipped' | 'Failed';

export interface EmailIntakeItemResult {
  messageId: string;
  receivedAtUtc: string;
  from: string;
  subject: string;
  attachments: string[];
  documentIds: string[];
  outcome: EmailIntakeOutcome;
  detail: string;
}

export interface EmailIntakeRun {
  id: string;
  sourceId: string;
  trigger: string;
  status: string;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  emailsRead: number;
  documentsCreated: number;
  emailsSkipped: number;
  emailsFailed: number;
  errorMessage: string | null;
  items: EmailIntakeItemResult[];
}

/** The parts of an integration source the email page uses. */
export interface EmailSourceRecord {
  id: string;
  name: string;
  sourceType: string;
  status: string;
  configurationJson: string;
  lastTestResult: string;
  lastSyncAtUtc: string | null;
  totalDocumentsIngested: number;
  isEnabled: boolean;
  version: number;
}

/** Folder id prefix that asks the server to create a Gmail label by name on first use. */
export const NEW_LABEL_PREFIX = 'new:';

export const DEFAULT_GMAIL_LABELS = { imported: 'Bold IDP/Imported', failed: 'Bold IDP/Failed' } as const;

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.modify';
export const GMAIL_DELEGATION_PATH = 'Security > Access and data control > API controls > Manage domain-wide delegation';

export function isGmail(config: Pick<EmailSourceConfig, 'provider'>) {
  return config.provider === 'GoogleWorkspace';
}

/** Words that differ between providers: Gmail has labels, not folders. */
export function providerTerms(config: Pick<EmailSourceConfig, 'provider'>) {
  return isGmail(config)
    ? { folder: 'Label', folderLower: 'label', providerName: 'Google Workspace', secretLabel: 'Service account key variable', inbox: 'INBOX' }
    : { folder: 'Folder', folderLower: 'folder', providerName: 'Microsoft 365', secretLabel: 'Client secret variable', inbox: 'Inbox' };
}

export const SUPPORTED_FILE_TYPES = ['pdf', 'png', 'jpg', 'jpeg', 'tif', 'tiff', 'docx', 'doc'] as const;

export const POLL_OPTIONS = [1, 5, 15, 60] as const;

export const DOCUMENT_TYPE_OPTIONS = [
  { value: 'Auto', label: 'Auto-classify' },
  { value: 'Invoice', label: 'Invoice' },
  { value: 'PurchaseOrder', label: 'Purchase order' },
  { value: 'Receipt', label: 'Receipt' },
] as const;

export const DEFAULT_EMAIL_CONFIG: EmailSourceConfig = {
  provider: 'Microsoft365',
  directoryTenantId: '',
  clientId: '',
  secretVariableName: '',
  mailbox: '',
  folderId: '',
  folderName: 'Inbox',
  readMode: 'UnreadOnly',
  pollMinutes: 5,
  maxEmailsPerRun: 50,
  startFrom: 'NewOnly',
  allowedSenders: [],
  blockedSenders: [],
  subjectKeywords: [],
  fileTypes: [...SUPPORTED_FILE_TYPES],
  maxFileSizeMb: 50,
  skipInlineImagesUnderKb: 20,
  afterImport: 'MarkReadAndMove',
  importedFolderId: '',
  importedFolderName: '',
  failedFolderId: '',
  failedFolderName: '',
  documentType: 'Auto',
};

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type WizardStep = 1 | 2 | 3 | 4 | 5;

/** Errors that block leaving a step. Same rules as the server's Validate(). */
export function validateStep(step: WizardStep, config: EmailSourceConfig, sourceName: string): string[] {
  const errors: string[] = [];

  if (step === 1) {
    if (!sourceName.trim()) errors.push('Give the source a name.');
    if (!isGmail(config)) {
      if (!GUID.test(config.directoryTenantId.trim())) errors.push('Directory (tenant) ID must be a GUID.');
      if (!GUID.test(config.clientId.trim())) errors.push('Application (client) ID must be a GUID.');
    }
    const secretLabel = providerTerms(config).secretLabel;
    if (!config.secretVariableName.trim()) {
      errors.push(`${secretLabel} name is required.`);
    } else if (!ENV_NAME.test(config.secretVariableName.trim())) {
      errors.push('Enter the name of the server setting that holds the secret (letters, digits, underscore), not the secret itself.');
    }
    if (!EMAIL.test(config.mailbox.trim())) errors.push('Mailbox must be an email address.');
  }

  if (step === 2) {
    if (!Number.isInteger(config.pollMinutes) || config.pollMinutes < 1 || config.pollMinutes > 1440) {
      errors.push('Check interval must be between 1 and 1440 minutes.');
    }
    if (!Number.isInteger(config.maxEmailsPerRun) || config.maxEmailsPerRun < 1 || config.maxEmailsPerRun > 200) {
      errors.push('Emails per check must be between 1 and 200.');
    }
  }

  if (step === 3) {
    if (config.fileTypes.length === 0) errors.push('Choose at least one file type.');
    if (!Number.isInteger(config.maxFileSizeMb) || config.maxFileSizeMb < 1 || config.maxFileSizeMb > 100) {
      errors.push('Max file size must be between 1 and 100 MB.');
    }
  }

  if (step === 4) {
    if (config.afterImport === 'MarkReadAndMove' && !config.importedFolderId) {
      errors.push(isGmail(config) ? 'Choose the label for imported emails.' : 'Choose the folder that imported emails are moved to.');
    }
    const readFolder = config.folderId || (isGmail(config) ? 'INBOX' : 'inbox');
    if (config.importedFolderId && config.importedFolderId.toLowerCase() === readFolder.toLowerCase()) {
      errors.push(`The imported-emails ${providerTerms(config).folderLower} must be different from the ${providerTerms(config).folderLower} being read.`);
    }
  }

  return errors;
}

/** All steps at once, for Save and Turn on. */
export function validateAll(config: EmailSourceConfig, sourceName: string): string[] {
  return ([1, 2, 3, 4] as WizardStep[]).flatMap((step) => validateStep(step, config, sourceName));
}

/** Splits a textarea or comma list into trimmed, non-empty, unique entries. */
export function parseList(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(/[\n,;]/)
    .map((entry) => entry.trim())
    .filter((entry) => {
      if (!entry || seen.has(entry.toLowerCase())) return false;
      seen.add(entry.toLowerCase());
      return true;
    });
}

/** Reads saved JSON back into a full config, keeping defaults for anything missing. */
export function parseEmailConfig(json: string | null | undefined): EmailSourceConfig {
  if (!json) return { ...DEFAULT_EMAIL_CONFIG };
  try {
    const parsed = JSON.parse(json) as Partial<EmailSourceConfig>;
    return { ...DEFAULT_EMAIL_CONFIG, ...parsed };
  } catch {
    return { ...DEFAULT_EMAIL_CONFIG };
  }
}

/** Body for POST/PUT /api/v1/integrations/sources. */
export function buildSourcePayload(config: EmailSourceConfig, sourceName: string) {
  const gmail = isGmail(config);
  return {
    name: sourceName.trim(),
    sourceType: 'Email',
    authMethod: gmail ? 'ServiceAccount' : 'OAuth2',
    credentialRef: 'EnvironmentVariable',
    credentialPath: config.secretVariableName.trim(),
    configurationJson: JSON.stringify(trimConfig(config)),
    notes: gmail
      ? 'Email inbox (Google Workspace). Network team: outbound HTTPS to gmail.googleapis.com and oauth2.googleapis.com; domain-wide delegation with scope gmail.modify.'
      : 'Email inbox (Microsoft 365). Network team: outbound HTTPS to graph.microsoft.com and login.microsoftonline.com; Mail.ReadWrite application permission with admin consent.',
  };
}

/** Settings to keep when the provider changes: ids and folders of the old provider no longer apply. */
export function switchProvider(config: EmailSourceConfig, provider: MailProvider): EmailSourceConfig {
  if (config.provider === provider) return config;
  const gmail = provider === 'GoogleWorkspace';
  return {
    ...config,
    provider,
    directoryTenantId: gmail ? '' : config.directoryTenantId,
    clientId: gmail ? '' : config.clientId,
    secretVariableName: '',
    folderId: '',
    folderName: gmail ? 'INBOX' : 'Inbox',
    importedFolderId: gmail ? NEW_LABEL_PREFIX + DEFAULT_GMAIL_LABELS.imported : '',
    importedFolderName: gmail ? DEFAULT_GMAIL_LABELS.imported : '',
    failedFolderId: '',
    failedFolderName: '',
  };
}

export function trimConfig(config: EmailSourceConfig): EmailSourceConfig {
  return {
    ...config,
    directoryTenantId: config.directoryTenantId.trim(),
    clientId: config.clientId.trim(),
    secretVariableName: config.secretVariableName.trim(),
    mailbox: config.mailbox.trim(),
  };
}

export interface ActivityTotals {
  emailsRead: number;
  documentsCreated: number;
  emailsSkipped: number;
  emailsFailed: number;
}

/** Sums runs that started within the last 24 hours of `now`. */
export function totalsForLastDay(runs: EmailIntakeRun[], now: Date = new Date()): ActivityTotals {
  const since = now.getTime() - 24 * 60 * 60 * 1000;
  return runs
    .filter((run) => run.startedAtUtc && Date.parse(run.startedAtUtc) >= since)
    .reduce<ActivityTotals>(
      (sum, run) => ({
        emailsRead: sum.emailsRead + run.emailsRead,
        documentsCreated: sum.documentsCreated + run.documentsCreated,
        emailsSkipped: sum.emailsSkipped + run.emailsSkipped,
        emailsFailed: sum.emailsFailed + run.emailsFailed,
      }),
      { emailsRead: 0, documentsCreated: 0, emailsSkipped: 0, emailsFailed: 0 },
    );
}

/** One row per email across runs, newest first. */
export function recentItems(runs: EmailIntakeRun[], limit = 50): EmailIntakeItemResult[] {
  return runs
    .flatMap((run) => run.items)
    .sort((a, b) => Date.parse(b.receivedAtUtc) - Date.parse(a.receivedAtUtc))
    .slice(0, limit);
}
