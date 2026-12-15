import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { UploadPage, MAX_BATCH_FILES } from './UploadPage';
import * as uploadService from '@/services/upload.service';
import * as uploadIntent from '@/services/uploadIntent.service';

vi.mock('@/services/upload.service', () => ({
  uploadDocument: vi.fn(),
  validateUploadFile: vi.fn(),
  refreshRepositoryAfterUpload: vi.fn(),
}));

vi.mock('@/services/uploadIntent.service', () => ({
  consumeQueuedUploadFile: vi.fn(),
  queueRepositoryFocusDocumentId: vi.fn(),
}));

function makeFile(name: string, size = 1024, type = 'application/pdf') {
  return new File(['x'.repeat(size)], name, { type });
}

describe('UploadPage multi-file upload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(uploadIntent.consumeQueuedUploadFile).mockReturnValue(null);
    vi.mocked(uploadService.validateUploadFile).mockReturnValue(null);
    vi.mocked(uploadService.uploadDocument).mockImplementation(async ({ file }) => ({
      uploadId: `upl_${file.name}`,
      document: {
        documentId: `DOC_${file.name}`,
        fileName: file.name,
        fileSignature: 'sig',
        status: 'Processing',
        currentStage: 'Document Registered',
        progress: 10,
        source: 'web',
        receivedAt: new Date().toISOString(),
        uploadedBy: 'test-user',
        confidence: 90,
      },
      status: 'processing',
      message: 'Processing started',
    }));
    vi.mocked(uploadService.refreshRepositoryAfterUpload).mockResolvedValue(undefined as never);
  });

  it('renders upload page with multi-file capabilities and cap of 20', () => {
    render(
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Upload Documents' })).toBeInTheDocument();
    expect(screen.getByText(`Up to ${MAX_BATCH_FILES}`)).toBeInTheDocument();
    expect(screen.getByText('No files selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload Documents' })).toBeDisabled();
  });

  it('picks up queued upload file from intent service and validates', async () => {
    const file = makeFile('invoice.pdf');
    vi.mocked(uploadIntent.consumeQueuedUploadFile).mockReturnValue(file);

    render(
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('1 of 20 files selected')).toBeInTheDocument();
    expect(screen.getByText('invoice.pdf')).toBeInTheDocument();
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload 1 Document' })).toBeEnabled();
  });

  it('uploads the queued file, marks it Processing and allows starting over', async () => {
    const user = userEvent.setup();
    const file = makeFile('receipt.jpg', 2048, 'image/jpeg');
    vi.mocked(uploadIntent.consumeQueuedUploadFile).mockReturnValue(file);

    render(
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    );

    const button = screen.getByRole('button', { name: 'Upload 1 Document' });
    await user.click(button);

    await waitFor(() => {
      expect(uploadService.uploadDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          file,
          sourceChannel: 'web',
        })
      );
    });

    expect(await screen.findByText('1 of 1 file(s) uploaded.')).toBeInTheDocument();
    expect(screen.getByText('Processing')).toBeInTheDocument();
    expect(uploadIntent.queueRepositoryFocusDocumentId).toHaveBeenCalledWith('DOC_receipt.jpg');
    expect(uploadService.refreshRepositoryAfterUpload).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Upload More' }));
    expect(screen.getByText('No files selected')).toBeInTheDocument();
  });

  it('flags an invalid file type and prevents submission', async () => {
    const file = makeFile('archive.zip', 100, 'application/zip');
    vi.mocked(uploadIntent.consumeQueuedUploadFile).mockReturnValue(file);
    vi.mocked(uploadService.validateUploadFile).mockReturnValue('Unsupported file type. Use PDF, JPG, or PNG.');

    render(
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('archive.zip')).toBeInTheDocument();
    expect(screen.getByText('Invalid')).toBeInTheDocument();
    expect(screen.getByText('Unsupported file type. Use PDF, JPG, or PNG.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload Documents' })).toBeDisabled();
  });

  it('handles partial failures and allows retrying failed files', async () => {
    const user = userEvent.setup();
    const file1 = makeFile('doc1.pdf');
    vi.mocked(uploadIntent.consumeQueuedUploadFile).mockReturnValue(file1);
    vi.mocked(uploadService.uploadDocument).mockRejectedValueOnce(new Error('Network drop'));

    render(
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Upload 1 Document' }));

    expect(await screen.findByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('Network drop')).toBeInTheDocument();
    expect(screen.getByText('1 failed; retry them below.')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: 'Retry 1 Failed' });
    expect(retryBtn).toBeEnabled();

    // Now let retry succeed
    vi.mocked(uploadService.uploadDocument).mockResolvedValueOnce({
      uploadId: 'upl_doc1_retry',
      document: {
        documentId: 'DOC_1_SUCCESS',
        fileName: 'doc1.pdf',
        fileSignature: 'sig',
        status: 'Processing',
        currentStage: 'Document Registered',
        progress: 10,
        source: 'web',
        receivedAt: new Date().toISOString(),
        uploadedBy: 'test-user',
        confidence: 90,
      },
      status: 'processing',
      message: 'Processing started',
    });

    await user.click(retryBtn);

    expect(await screen.findByText('Processing')).toBeInTheDocument();
    expect(screen.getByText('1 of 1 file(s) uploaded.')).toBeInTheDocument();
  });

  it('does not render the Document Information section (Document Type or Notes)', () => {
    render(
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    );

    expect(screen.queryByRole('heading', { name: 'Document Information' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Document Type/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Notes/i)).not.toBeInTheDocument();
  });
});
