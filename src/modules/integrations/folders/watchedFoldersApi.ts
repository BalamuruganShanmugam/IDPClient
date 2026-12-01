// S-009D server API for watched folders. Activity is shared with email sources (/source-activity).
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { FILE_TYPES, toFolderRequest, type FolderAfterImport, type FolderFileType, type FolderSourceDraft } from './watchedFolderRules';

export type FolderSourceStatus = 'Active' | 'Paused' | 'NeedsAttention';

export type FolderSourceDto = {
  id: string;
  name: string;
  path: string;
  includeSubfolders: boolean;
  fileTypes: string[];
  namePattern?: string | null;
  settleSeconds: number;
  afterImport: FolderAfterImport;
  processedFolder?: string | null;
  failedFolder: string;
  maxRetries: number;
  pollIntervalMinutes: number;
  enabled: boolean;
  status: FolderSourceStatus;
  connectionError?: string | null;
  lastCheckedOn?: string | null;
  importedToday: number;
  createdOn: string;
  updatedOn: string;
};

export type FolderIntakeSettings = { enabled: boolean; allowedRoots: string[]; fileTypes: string[]; maxFileSizeMb: number };

export type FolderTestResult = { succeeded: boolean; checks: Array<{ name: string; passed: boolean; detail?: string | null }> };

export type FolderBrowse = { path?: string | null; parent?: string | null; folders: string[] };

export type SourceActivityDto = {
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

export type SourceActivityPage = { items: SourceActivityDto[]; page: number; pageSize: number; total: number };

function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

const post = <T>(path: string, body?: unknown) => requestJson<unknown>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }).then((r) => unwrap<T>(r));

export const fetchFolderSources = async () => unwrap<FolderSourceDto[]>(await requestJson<unknown>(API_ENDPOINTS.folderSources.list)) ?? [];

export const fetchFolderIntakeSettings = async () => unwrap<FolderIntakeSettings>(await requestJson<unknown>(API_ENDPOINTS.folderSources.settings));

export async function fetchSourceActivity(sourceIds?: string[], pageSize = 50): Promise<SourceActivityPage> {
  const query = new URLSearchParams({ page: '1', pageSize: String(pageSize) });
  const page = unwrap<SourceActivityPage>(await requestJson<unknown>(`${API_ENDPOINTS.sourceActivity}?${query.toString()}`));
  if (!sourceIds) return page;
  const ids = new Set(sourceIds);
  return { ...page, items: (page?.items ?? []).filter((a) => ids.has(a.sourceId)) };
}

export async function browseFolders(path?: string): Promise<FolderBrowse> {
  const query = path ? `?${new URLSearchParams({ path }).toString()}` : '';
  return unwrap<FolderBrowse>(await requestJson<unknown>(`${API_ENDPOINTS.folderSources.browse}${query}`));
}

export const createFolderSource = (draft: FolderSourceDraft) => post<FolderSourceDto>(API_ENDPOINTS.folderSources.list, toFolderRequest(draft));

export const updateFolderSource = (id: string, draft: FolderSourceDraft) =>
  requestJson<unknown>(API_ENDPOINTS.folderSources.detail(id), { method: 'PUT', body: JSON.stringify(toFolderRequest(draft)) }).then((r) => unwrap<FolderSourceDto>(r));

export const deleteFolderSource = (id: string) => requestJson<void>(API_ENDPOINTS.folderSources.detail(id), { method: 'DELETE' });

export const pauseFolderSource = (id: string) => post<FolderSourceDto>(API_ENDPOINTS.folderSources.pause(id));

export const resumeFolderSource = (id: string) => post<FolderSourceDto>(API_ENDPOINTS.folderSources.resume(id));

export const checkFolderSourceAgain = (id: string) => post<FolderSourceDto>(API_ENDPOINTS.folderSources.checkAgain(id));

export const testFolderSource = (draft: FolderSourceDraft) => post<FolderTestResult>(API_ENDPOINTS.folderSources.test, toFolderRequest(draft));

export function draftFromFolderSource(source: FolderSourceDto): FolderSourceDraft {
  return {
    name: source.name,
    path: source.path,
    includeSubfolders: source.includeSubfolders,
    fileTypes: FILE_TYPES.filter((t) => (source.fileTypes ?? []).some((f) => f.toUpperCase() === t)) as FolderFileType[],
    namePattern: source.namePattern ?? '',
    settleSeconds: source.settleSeconds,
    afterImport: source.afterImport,
    processedFolder: source.processedFolder ?? 'Processed',
    failedFolder: source.failedFolder,
    maxRetries: source.maxRetries,
    pollIntervalMinutes: source.pollIntervalMinutes,
    enabled: source.enabled,
  };
}
