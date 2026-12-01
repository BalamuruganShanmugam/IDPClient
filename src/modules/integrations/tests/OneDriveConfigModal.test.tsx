import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OneDriveConfigModal } from '../components/OneDriveConfigModal';

const createSource = vi.fn();
const refetch = vi.fn(async () => undefined);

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
  fetchOneDriveFiles: vi.fn(async () => []),
}));

vi.mock('../services/oneDriveDocumentImport', () => ({
  registerFetchedDocuments: vi.fn(() => []),
}));

describe('OneDriveConfigModal', () => {
  beforeEach(() => {
    createSource.mockReset();
    refetch.mockReset();
  });

  it('renders the authentication dialog', () => {
    render(<OneDriveConfigModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Connect OneDrive' })).toBeInTheDocument();
    expect(screen.getByLabelText('Source name')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });

  it('moves from authentication to location after a successful connection test', async () => {
    render(<OneDriveConfigModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Source name'), { target: { value: 'AP OneDrive' } });
    fireEvent.change(screen.getByLabelText('Microsoft Entra tenant'), { target: { value: 'contoso.onmicrosoft.com' } });
    fireEvent.change(screen.getByLabelText('Application (client) id'), { target: { value: '11111111-1111-1111-1111-111111111111' } });
    fireEvent.change(screen.getByLabelText('Credential reference'), { target: { value: 'ONEDRIVE_CLIENT_SECRET' } });
    fireEvent.change(screen.getByLabelText('Drive id'), { target: { value: 'b!drive-id' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(screen.getByLabelText('Folder path')).toBeInTheDocument());
  });

  it('creates the source and registers imported files when saving', async () => {
    createSource.mockResolvedValue({ id: 'source-1', name: 'AP OneDrive' });

    const onSuccess = vi.fn();
    render(<OneDriveConfigModal isOpen={true} onClose={vi.fn()} onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText('Source name'), { target: { value: 'AP OneDrive' } });
    fireEvent.change(screen.getByLabelText('Microsoft Entra tenant'), { target: { value: 'contoso.onmicrosoft.com' } });
    fireEvent.change(screen.getByLabelText('Application (client) id'), { target: { value: '11111111-1111-1111-1111-111111111111' } });
    fireEvent.change(screen.getByLabelText('Credential reference'), { target: { value: 'ONEDRIVE_CLIENT_SECRET' } });
    fireEvent.change(screen.getByLabelText('Drive id'), { target: { value: 'b!drive-id' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(screen.getByLabelText('Folder path')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Save & import' }));

    await waitFor(() => expect(createSource).toHaveBeenCalled());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ sourceId: 'source-1', importedCount: 0 }))); 
  });
});