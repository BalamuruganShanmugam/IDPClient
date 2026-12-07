import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/document-repository/documentWorkspace.queries', () => ({
  useDocumentWorkspaceQuery: vi.fn(),
}));

vi.mock('@/modules/extraction/extraction.queries', () => ({
  useDocumentExtractionQuery: vi.fn(),
}));

vi.mock('@syncfusion/ej2-react-pdfviewer', () => ({
  Annotation: function Annotation() { return null; },
  BookmarkView: function BookmarkView() { return null; },
  FormFields: function FormFields() { return null; },
  Inject: () => null,
  LinkAnnotation: function LinkAnnotation() { return null; },
  Magnification: function Magnification() { return null; },
  Navigation: function Navigation() { return null; },
  PdfViewerComponent: ({ documentPath }: { documentPath?: string }) => <div data-testid="pdf-viewer">{documentPath}</div>,
  Print: function Print() { return null; },
  ThumbnailView: function ThumbnailView() { return null; },
  TextSearch: function TextSearch() { return null; },
  Toolbar: function Toolbar() { return null; },
}));

import { useDocumentExtractionQuery } from '@/modules/extraction/extraction.queries';
import { useDocumentWorkspaceQuery } from '@/modules/document-repository/documentWorkspace.queries';
vi.mock('@/features/review-workspace/api/resolveReviewForDocument', () => ({ resolveReviewIdForDocument: vi.fn() }));
import { resolveReviewIdForDocument } from '@/features/review-workspace/api/resolveReviewForDocument';
import { DocumentWorkspacePage } from './DocumentWorkspacePage';

const mockedWorkspaceQuery = vi.mocked(useDocumentWorkspaceQuery);
const mockedExtractionQuery = vi.mocked(useDocumentExtractionQuery);

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, blob: async () => new Blob(['%PDF-1.4'], { type: 'application/pdf' }) }));
  mockedWorkspaceQuery.mockReset();
  mockedExtractionQuery.mockReset();
});

describe('DocumentWorkspacePage', () => {
  it('renders the unified document viewer workspace', async () => {
    mockedWorkspaceQuery.mockReturnValue({
      data: {
        documentId: 'DOC001',
        displayFileName: 'InsuranceClaim.pdf',
        documentType: 'Insurance Claim',
        documentStatus: 'Processing',
        currentStage: 'Extraction Result',
        progress: 82,
        confidence: 95,
        source: 'Upload',
        receivedAt: '2026-10-15T09:30:00.000Z',
        uploadedBy: 'John',
        tenantId: 'tenant-1',
        updatedAt: '2026-10-15T09:45:00.000Z',
        pageCount: 12,
        previewUrl: 'https://example.com/doc.pdf',
        uploadedAt: '2026-10-15T09:30:00.000Z',
      },
      isPending: false,
      isError: false,
      error: null,
    } as never);

    mockedExtractionQuery.mockReturnValue({
      data: {
        documentId: 'DOC001',
        documentName: 'InsuranceClaim.pdf',
        documentType: 'Insurance Claim',
        documentStatus: 'Processing',
        currentStage: 'Extraction Result',
        progress: 82,
        overallConfidence: 95,
        extractedAt: '2026-10-15T10:00:00.000Z',
        extractionEngine: 'Bold-IDP',
        extractionVersion: '1.0',
        fields: [
          {
            fieldName: 'Claim Number',
            fieldValue: 'CLM-1001',
            confidence: 98,
            pageNumber: 1,
            source: 'OCR',
            validationStatus: 'Verified',
            boundingBoxReference: 'page-1-box-1',
          },
        ],
      },
      isPending: false,
      isError: false,
      error: null,
    } as never);

    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/DOC001']}>
        <Routes>
          <Route path="/documents/:documentId" element={<DocumentWorkspacePage />} />
        </Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    expect(screen.getByRole('heading', { name: 'InsuranceClaim.pdf' })).toBeInTheDocument();
    expect(screen.getByText('Extraction Results')).toBeInTheDocument();
    expect(screen.getByText('Processing Timeline')).toBeInTheDocument();
    expect(screen.getByText('DOCUMENT DETAILS')).toBeInTheDocument();
    expect(screen.getByText('Read Only')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View History' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back To Documents/ })).toBeInTheDocument();
    expect(await screen.findByTestId('pdf-viewer')).toHaveTextContent('data:application/pdf;base64,');
    expect(screen.getByRole('button', { name: /claim number/i })).toBeInTheDocument();
    expect(screen.getByText('Low Field Confidence')).toBeInTheDocument();
  });

  it('shows a waiting message instead of a 404 error while extraction is still in progress', () => {
    mockedWorkspaceQuery.mockReturnValue({
      data: { documentId: 'DOC001', documentName: 'InsuranceClaim.pdf', documentType: 'Insurance Claim', status: 'Queued', documentStatus: 'Queued', currentStage: 'Queued', progress: 0, uploadedAt: '2026-10-15T09:30:00.000Z' },
      isPending: false, isError: false, error: null,
    } as never);
    mockedExtractionQuery.mockReturnValue({
      data: undefined, isPending: false, isError: true, error: new Error('Request failed with status 404'), refetch: vi.fn(),
    } as never);

    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/DOC001']}>
        <Routes><Route path="/documents/:documentId" element={<DocumentWorkspacePage />} /></Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    expect(screen.getByText('Extraction in progress')).toBeInTheDocument();
    expect(screen.queryByText('Extraction unavailable')).not.toBeInTheDocument();
  });

  it('Open Review is a secondary button that opens the enterprise review workspace, or explains when none exists', async () => {
    mockedWorkspaceQuery.mockReturnValue({
      data: { documentId: 'DOC1', displayFileName: 'a.pdf', documentType: 'Claim', status: 'ReviewRequired', documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted', progress: 100, confidence: 85, source: 'Upload', receivedAt: '2026-10-15T09:30:00.000Z', uploadedBy: 'x', tenantId: 't', updatedAt: '2026-10-15T09:30:00.000Z' },
      isPending: false, isError: false, error: null,
    } as never);
    mockedExtractionQuery.mockReturnValue({ data: undefined, isPending: false, isError: false, error: null, refetch: vi.fn() } as never);
    vi.mocked(resolveReviewIdForDocument).mockResolvedValueOnce(null).mockResolvedValueOnce('R7');

    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/DOC1']}>
        <Routes>
          <Route path="/documents/:documentId" element={<DocumentWorkspacePage />} />
          <Route path="/reviews/:reviewId/workspace" element={<div>enterprise review R</div>} />
          <Route path="/documents/:documentId/review" element={<div>legacy review</div>} />
        </Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    // A document in review can be reprocessed (classified again against the current schemas).
    fireEvent.click(screen.getByRole('button', { name: 'Reprocess' }));
    expect(screen.getByRole('heading', { name: 'Reprocess Document' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('heading', { name: 'Reprocess Document' })).toBeNull();

    const button = screen.getByRole('button', { name: 'Open Review' });
    expect(button).toHaveClass('secondary-button');
    fireEvent.click(button);
    expect(await screen.findByText('No review record was found for this document yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Review' }));
    expect(await screen.findByText('enterprise review R')).toBeInTheDocument();
    expect(screen.queryByText('legacy review')).not.toBeInTheDocument();
  });

  it('reports an error when the workspace is unavailable', () => {
    mockedWorkspaceQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      error: new Error('Request failed with status 404'),
    } as never);

    mockedExtractionQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
      error: null,
    } as never);

    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/DOC001']}>
        <Routes>
          <Route path="/documents/:documentId" element={<DocumentWorkspacePage />} />
        </Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    expect(screen.getByText('Document workspace unavailable')).toBeInTheDocument();
    expect(screen.getByText('Request failed with status 404')).toBeInTheDocument();
  });

  it('shows an error state with Retry and Download Original when the file cannot be fetched', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    mockedWorkspaceQuery.mockReturnValue({
      data: { documentId: 'DOC002', displayFileName: 'a.pdf', documentType: 'Invoice', documentStatus: 'Completed', currentStage: 'Export', progress: 100, confidence: 90, source: 'Upload', receivedAt: '2026-10-15T09:30:00.000Z', uploadedBy: 'J', tenantId: 't', updatedAt: '2026-10-15T09:45:00.000Z', previewUrl: 'https://example.com/missing.pdf' },
      isPending: false, isError: false, error: null,
    } as never);
    mockedExtractionQuery.mockReturnValue({ data: undefined, isPending: false, isError: false, error: null } as never);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/DOC002']}>
        <Routes><Route path="/documents/:documentId" element={<DocumentWorkspacePage />} /></Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );
    expect(await screen.findByText('Unable to load document.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download Original' })).toBeInTheDocument();
    expect(screen.queryByTestId('pdf-viewer')).toBeNull();
    // Approved documents are not reprocessed.
    expect(screen.queryByRole('button', { name: 'Reprocess' })).toBeNull();
  });
});
