// S-009F server API for SFTP sources. Activity is shared with email and folder sources (/source-activity).
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { fetchSourceActivity } from '../folders/watchedFoldersApi';
import { newSftpDraft, toSftpRequest, type SftpAfterImport, type SftpAuthMethod, type SftpSourceDraft } from './sftpSourceRules';

export { fetchSourceActivity };

export type SftpSourceStatus = 'Draft' | 'Running' | 'Warning' | 'Error' | 'Paused';

export type SftpSourceDto = {
  id: string;
  name: string;
  description?: string | null;
  host: string;
  port: number;
  username: string;
  authMethod: SftpAuthMethod;
  hasPassword: boolean;
  hasPrivateKey: boolean;
  hasPrivateKeyPassphrase: boolean;
  privateKeyInfo?: string | null;
  hostKeyFingerprint?: string | null;
  sourceFolder: string;
  includeSubfolders: boolean;
  afterImport: SftpAfterImport;
  processedFolder?: string | null;
  failedFolder?: string | null;
  pollIntervalMinutes: number;
  enabled: boolean;
  status: SftpSourceStatus;
  lastError?: string | null;
  consecutiveFailures: number;
  lastCheckedOn?: string | null;
  nextPollOn?: string | null;
  importedToday: number;
  createdOn: string;
  updatedOn: string;
};

export type SftpCheckStatus = 'Passed' | 'Failed' | 'Warning';

export type SftpTestResult = {
  succeeded: boolean;
  /** Key the server presented, for "Trust this host key". */
  hostKey?: { keyType: string; fingerprint: string } | null;
  /** True when a saved fingerprint did not match the server. */
  hostKeyChanged?: boolean;
  checks: Array<{ name: string; status: SftpCheckStatus; detail?: string | null }>;
};

export type SftpIntakeSettings = { enabled: boolean; maxFileSizeMb: number; fileTypes: string[] };

function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

const post = <T>(path: string, body?: unknown) =>
  requestJson<unknown>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }).then((r) => unwrap<T>(r));

export const fetchSftpSources = async () => unwrap<SftpSourceDto[]>(await requestJson<unknown>(API_ENDPOINTS.sftpSources.list)) ?? [];

export const fetchSftpSettings = async () => unwrap<SftpIntakeSettings>(await requestJson<unknown>(API_ENDPOINTS.sftpSources.settings));

export const createSftpSource = (draft: SftpSourceDraft) => post<SftpSourceDto>(API_ENDPOINTS.sftpSources.list, toSftpRequest(draft));

export const updateSftpSource = (id: string, draft: SftpSourceDraft) =>
  requestJson<unknown>(API_ENDPOINTS.sftpSources.detail(id), { method: 'PUT', body: JSON.stringify(toSftpRequest(draft)) }).then((r) => unwrap<SftpSourceDto>(r));

export const deleteSftpSource = (id: string) => requestJson<void>(API_ENDPOINTS.sftpSources.detail(id), { method: 'DELETE' });

export const pauseSftpSource = (id: string) => post<SftpSourceDto>(API_ENDPOINTS.sftpSources.pause(id));

export const resumeSftpSource = (id: string) => post<SftpSourceDto>(API_ENDPOINTS.sftpSources.resume(id));

export const pollSftpSourceNow = (id: string) => post<SftpSourceDto>(API_ENDPOINTS.sftpSources.pollNow(id));

/** Test a draft. When editing, `id` lets the server use the saved secrets for fields left empty. */
export const testSftpSource = (draft: SftpSourceDraft, id?: string) => post<SftpTestResult>(API_ENDPOINTS.sftpSources.test, toSftpRequest(draft, id));

/** Draft for editing. Secrets are never returned, so they stay undefined ("keep saved"). */
export function draftFromSftpSource(source: SftpSourceDto): SftpSourceDraft {
  const base = newSftpDraft();
  return {
    ...base,
    name: source.name,
    description: source.description ?? '',
    host: source.host,
    port: String(source.port),
    username: source.username,
    authMethod: source.authMethod,
    hostKeyFingerprint: source.hostKeyFingerprint ?? '',
    sourceFolder: source.sourceFolder,
    includeSubfolders: source.includeSubfolders,
    afterImport: source.afterImport,
    processedFolder: source.processedFolder ?? base.processedFolder,
    failedFolder: source.failedFolder ?? '',
    pollIntervalMinutes: source.pollIntervalMinutes,
    enabled: source.enabled,
  };
}
