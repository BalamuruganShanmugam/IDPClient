import { API_BASE_URL, API_VERSION_PREFIX } from '@/services/apiRoutes';

export interface OneDriveConnectionRequest {
  sourceName: string;
  directoryTenantId: string;
  clientId: string;
  credentialPath: string;
  driveId: string;
  accountType: 'Business' | 'Personal';
  authMode: 'Application' | 'Delegated';
  externalShare: boolean;
  folderPath: string;
  folderItemId: string;
  includeSubfolders: boolean;
  maxDepth: number;
  fileTypes: string[];
  fileNameFilter: string;
  maxFileSizeMb: number;
  scheduleEnabled: boolean;
  scheduleMinutes: number;
  maxItemsPerRun: number;
}

export interface OneDriveConnectionResponse {
  isConnected: boolean;
  message?: string;
  userDisplayName?: string;
}

export interface OneDriveFile {
  id: string;
  name: string;
  size: number;
  modified: string;
  mimeType: string;
  webUrl: string;
  downloadUrl?: string;
  extension: string;
  localFolderId?: string;
  localPath?: string;
}

const ONEDRIVE_API_BASE_URL = `${API_BASE_URL}${API_VERSION_PREFIX}/onedrive`;

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const data = await response.json() as { error?: string; message?: string; title?: string };
    return data.error ?? data.message ?? data.title ?? `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function testOneDriveConnection(request: OneDriveConnectionRequest): Promise<OneDriveConnectionResponse> {
  const response = await fetch(`${ONEDRIVE_API_BASE_URL}/test-connection`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(await readErrorDetail(response));
  }

  return response.json() as Promise<OneDriveConnectionResponse>;
}

export async function fetchOneDriveFiles(request: OneDriveConnectionRequest): Promise<OneDriveFile[]> {
  const response = await fetch(`${ONEDRIVE_API_BASE_URL}/fetch-files`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(await readErrorDetail(response));
  }

  const result = await response.json() as { success?: boolean; fileCount?: number; files?: OneDriveFile[] };
  return result.files ?? [];
}