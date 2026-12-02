// S-009C server API for email sources. Credentials are never returned by the server.
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { defaultImportedFolder, normalize, type AfterImportAction, type EmailSourceDraft, type EmailSourceType, toRequest } from './emailSourceRules';

export type EmailSourceStatus = 'Active' | 'Paused' | 'NeedsAttention';

export type EmailSourceDto = {
  id: string;
  name: string;
  type: EmailSourceType;
  account: string;
  mailboxAddress?: string | null;
  folder: string;
  allowedSenders: string[];
  subjectContains?: string | null;
  onlyUnread: boolean;
  ignoreInlineImages: boolean;
  afterImport: AfterImportAction;
  importedFolder?: string | null;
  failedFolder: string;
  maxRetries: number;
  pollIntervalMinutes: number;
  enabled: boolean;
  status: EmailSourceStatus;
  connectionError?: string | null;
  lastCheckedOn?: string | null;
  createdOn: string;
  updatedOn: string;
  connectionId?: string | null;
  imapHost?: string | null;
  imapPort?: number;
};

/** `readOnlyProviders`: providers the server signs in with read-only mail access (testing); their emails are left in the mailbox. */
export type EmailIntakeSettings = { connectorMode: 'Fake' | 'Live' | string; providers: Record<string, boolean>; readOnlyProviders?: string[] | null };

export type SignInStart = { authorizationUrl: string; state: string };

export type SignInResult = { status: 'Pending' | 'Completed' | 'Failed' | string; connectionId?: string | null; account?: string | null; error?: string | null };

export type EmailActivityDto = {
  id: string;
  sourceId: string;
  sourceName: string;
  receivedOn: string;
  from: string;
  subject: string;
  attachmentCount: number;
  result: 'Imported' | 'Skipped' | 'Failed' | string;
  detail: string;
  documentIds: string[];
  occurredOn: string;
};

export type EmailActivityPage = { items: EmailActivityDto[]; page: number; pageSize: number; total: number };

export type ConnectionTestResult = { succeeded: boolean; mode?: string; checks: Array<{ name: string; passed: boolean; detail?: string | null }> };

/** The server may wrap bodies as { data }; accept both. */
function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

const post = <T>(path: string, body?: unknown) => requestJson<unknown>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }).then((r) => unwrap<T>(r));

export const fetchEmailSources = async () => unwrap<EmailSourceDto[]>(await requestJson<unknown>(API_ENDPOINTS.emailSources.list)) ?? [];

export async function fetchEmailActivity(pageSize = 50): Promise<EmailActivityPage> {
  const query = new URLSearchParams({ page: '1', pageSize: String(pageSize) });
  return unwrap<EmailActivityPage>(await requestJson<unknown>(`${API_ENDPOINTS.emailSources.activity}?${query.toString()}`));
}

export async function fetchFolders(type: EmailSourceType, account: string, connectionId?: string, mailbox?: string): Promise<string[]> {
  const query = new URLSearchParams({ type });
  if (account) query.set('account', account);
  if (connectionId) query.set('connectionId', connectionId);
  if (mailbox) query.set('mailbox', mailbox);
  return unwrap<string[]>(await requestJson<unknown>(`${API_ENDPOINTS.emailSources.folders}?${query.toString()}`)) ?? [];
}

export const createEmailSource = (draft: EmailSourceDraft) => post<EmailSourceDto>(API_ENDPOINTS.emailSources.list, toRequest(draft));

export const updateEmailSource = (id: string, draft: EmailSourceDraft) =>
  requestJson<unknown>(API_ENDPOINTS.emailSources.detail(id), { method: 'PUT', body: JSON.stringify(toRequest(draft)) }).then((r) => unwrap<EmailSourceDto>(r));

export const deleteEmailSource = (id: string) => requestJson<void>(API_ENDPOINTS.emailSources.detail(id), { method: 'DELETE' });

export const pauseEmailSource = (id: string) => post<EmailSourceDto>(API_ENDPOINTS.emailSources.pause(id));

export const resumeEmailSource = (id: string) => post<EmailSourceDto>(API_ENDPOINTS.emailSources.resume(id));

export const pollEmailSourceNow = (id: string) => post<EmailSourceDto>(API_ENDPOINTS.emailSources.pollNow(id));

export const reconnectEmailSource = (id: string, signIn: { account?: string; connectionId?: string }) =>
  post<EmailSourceDto>(API_ENDPOINTS.emailSources.reconnect(id), { account: signIn.account ?? null, connectionId: signIn.connectionId ?? null });

export const fetchEmailIntakeSettings = async () => unwrap<EmailIntakeSettings>(await requestJson<unknown>(API_ENDPOINTS.emailSources.settings));

export const startSignIn = (provider: string, clientOrigin: string) => post<SignInStart>(API_ENDPOINTS.emailSources.signInStart(provider), { clientOrigin });

export async function fetchSignInResult(state: string): Promise<SignInResult> {
  return unwrap<SignInResult>(await requestJson<unknown>(`${API_ENDPOINTS.emailSources.signInResult}?${new URLSearchParams({ state }).toString()}`));
}

export const testEmailSource = (draft: EmailSourceDraft) => post<ConnectionTestResult>(API_ENDPOINTS.emailSources.test, toRequest(draft));

/** Edit form state from a saved source. */
export function draftFromSource(source: EmailSourceDto): EmailSourceDraft {
  return normalize({
    name: source.name,
    type: source.type,
    account: source.account,
    connectionId: source.connectionId ?? '',
    imapHost: source.imapHost ?? '',
    imapPort: String(source.imapPort ?? 993),
    password: '',
    passwordSaved: source.type === 'Imap',
    mailboxAddress: source.mailboxAddress ?? '',
    folder: source.folder,
    allowedSenders: (source.allowedSenders ?? []).join(', '),
    subjectContains: source.subjectContains ?? '',
    onlyUnread: source.onlyUnread,
    ignoreInlineImages: source.ignoreInlineImages,
    afterImport: source.afterImport,
    importedFolder: source.importedFolder ?? defaultImportedFolder(source.type),
    failedFolder: source.failedFolder,
    maxRetries: source.maxRetries,
    pollIntervalMinutes: source.pollIntervalMinutes,
    enabled: source.enabled,
  });
}
