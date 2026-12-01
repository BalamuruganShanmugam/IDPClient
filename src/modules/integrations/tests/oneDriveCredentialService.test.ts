import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchOneDriveFiles, testOneDriveConnection } from '../services/oneDriveCredentialService';

const request = {
  sourceName: 'OneDrive Source',
  directoryTenantId: 'contoso.onmicrosoft.com',
  clientId: '11111111-1111-1111-1111-111111111111',
  credentialPath: 'ONEDRIVE_CLIENT_SECRET',
  driveId: 'b!drive-id',
  accountType: 'Business' as const,
  authMode: 'Application' as const,
  externalShare: false,
  folderPath: '/Documents',
  folderItemId: '',
  includeSubfolders: false,
  maxDepth: 5,
  fileTypes: ['pdf'],
  fileNameFilter: '*',
  maxFileSizeMb: 50,
  scheduleEnabled: true,
  scheduleMinutes: 15,
  maxItemsPerRun: 1000,
};

describe('oneDriveCredentialService', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('targets the shared API endpoint for connection tests', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ isConnected: true, message: 'Connection successful' }),
    });

    await testOneDriveConnection(request);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/onedrive\/test-connection$/),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  it('throws the server error detail when the connection is rejected', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: 'authMode=Delegated is not available in Phase 1.' }),
    });

    await expect(testOneDriveConnection(request)).rejects.toThrow(
      'authMode=Delegated is not available in Phase 1.',
    );
  });

  it('returns the file list from the fetch endpoint', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        fileCount: 1,
        files: [
          {
            id: '1',
            name: 'invoice.pdf',
            size: 12,
            modified: '2024-01-01T00:00:00.000Z',
            mimeType: 'application/pdf',
            webUrl: 'https://example.test/invoice.pdf',
            downloadUrl: 'https://example.test/download',
            extension: '.pdf',
            localFolderId: 'folder-1',
            localPath: 'onedrive-imports/folder-1/invoice.pdf',
          },
        ],
      }),
    });

    await expect(fetchOneDriveFiles(request)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/onedrive\/fetch-files$/),
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });
});