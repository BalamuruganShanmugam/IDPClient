import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OneDriveConfigModal } from '../components/OneDriveConfigModal';

const createSource = vi.fn();
const refetch = vi.fn(async () => undefined);
const onSuccess = vi.fn();

vi.mock('../hooks/useIntegrationSources', () => ({
  useIntegrationSources: () => ({
    createSource,
    refetch,
    sources: [],
    loading: false,
    error: null,
    updateSource: vi.fn(),
    deleteSource: vi.fn(),
    testConnection: vi.fn(),
  }),
}));

vi.mock('../services/oneDriveCredentialService', () => ({
  testOneDriveConnection: vi.fn(async () => ({ isConnected: true })),
  fetchOneDriveFiles: vi.fn(async () => [{ id: '1', name: 'invoice.pdf', size: 10, modified: '2024-01-01T00:00:00.000Z', mimeType: 'application/pdf', webUrl: 'https://example.test/invoice.pdf', extension: '.pdf' }]),
}));

vi.mock('../services/oneDriveDocumentImport', () => ({
  registerFetchedDocuments: vi.fn(() => [{ documentId: '1', fileName: 'invoice.pdf' }]),
}));

describe('OneDrive dialog integration', () => {
  beforeEach(() => {
    createSource.mockReset();
    refetch.mockReset();
    onSuccess.mockReset();
    createSource.mockResolvedValue({ id: 'source-1', name: 'AP OneDrive' });
  });

  it('runs the complete auth and import flow', async () => {
    render(<OneDriveConfigModal isOpen={true} onClose={vi.fn()} onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText('Source name'), { target: { value: 'AP OneDrive' } });
    fireEvent.change(screen.getByLabelText('Microsoft Entra tenant'), { target: { value: 'contoso.onmicrosoft.com' } });
    fireEvent.change(screen.getByLabelText('Application (client) id'), { target: { value: '11111111-1111-1111-1111-111111111111' } });
    fireEvent.change(screen.getByLabelText('Credential reference'), { target: { value: 'ONEDRIVE_CLIENT_SECRET' } });
    fireEvent.change(screen.getByLabelText('Drive id'), { target: { value: 'b!drive-id' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(screen.getByLabelText('Folder path')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Save & import' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });
});