import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useDocumentStatusQuery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useDocumentStatusQuery')>()),
  STATUS_POLL_INTERVAL_MS: 50,
}));

vi.mock('@/services/document.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/document.service')>()),
  getDocumentWorkspace: vi.fn(),
}));

vi.mock('@/modules/extraction/extraction.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/extraction/extraction.service')>()),
  getDocumentExtraction: vi.fn(),
}));

vi.mock('@syncfusion/ej2-react-pdfviewer', () => ({
  Annotation: function Annotation() { return null; },
  BookmarkView: function BookmarkView() { return null; },
  FormFields: function FormFields() { return null; },
  Inject: () => null,
  LinkAnnotation: function LinkAnnotation() { return null; },
  Magnification: function Magnification() { return null; },
  Navigation: function Navigation() { return null; },
  PdfViewerComponent: () => <div data-testid="pdf-viewer" />,
  Print: function Print() { return null; },
  ThumbnailView: function ThumbnailView() { return null; },
  TextSearch: function TextSearch() { return null; },
  Toolbar: function Toolbar() { return null; },
}));

import { getDocumentWorkspace } from '@/services/document.service';
import { getDocumentExtraction } from '@/modules/extraction/extraction.service';
import { DocumentWorkspacePage } from './DocumentWorkspacePage';

const workspace = (documentStatus: string, currentStage: string) => ({
  documentId: 'DOC1', displayFileName: 'claim.pdf', documentType: 'Claim', documentStatus, status: documentStatus, currentStage,
  progress: 0, confidence: 0, source: 'Upload', receivedAt: '2026-10-15T09:30:00.000Z', uploadedBy: 'John', tenantId: 't',
  updatedAt: '2026-10-15T09:45:00.000Z', pageCount: 1, documentUrl: 'https://example.com/doc.pdf', previewUrl: 'https://example.com/doc.pdf',
});

const extraction = {
  documentId: 'DOC1', documentName: 'claim.pdf', documentType: 'Claim', documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted',
  progress: 100, overallConfidence: 95, extractedAt: '2026-10-15T10:00:00.000Z', extractionEngine: 'Bold-IDP', extractionVersion: '1.0',
  fields: [{ fieldName: 'Claim Number', fieldValue: 'CLM-1001', confidence: 98, pageNumber: 1, source: 'OCR', validationStatus: 'Verified', boundingBoxReference: 'b1' }],
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
  vi.mocked(getDocumentWorkspace).mockReset();
  vi.mocked(getDocumentExtraction).mockReset();
});

describe('DocumentWorkspacePage auto-load', () => {
  it('shows the waiting message, then loads extraction by itself once processing finishes', async () => {
    let finished = false;
    vi.mocked(getDocumentWorkspace).mockImplementation(async () => (finished ? workspace('ReviewRequired', 'ExtractionCompleted') : workspace('Queued', 'Queued')) as never);
    vi.mocked(getDocumentExtraction).mockImplementation(async () => {
      if (!finished) throw new Error('Request failed with status 404');
      return extraction as never;
    });

    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/documents/DOC1']}>
          <Routes><Route path="/documents/:documentId" element={<DocumentWorkspacePage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider></Provider>,
    );

    expect(await screen.findByText('Extraction in progress')).toBeInTheDocument();
    expect(screen.queryByText('Extraction unavailable')).not.toBeInTheDocument();

    finished = true; // backend finishes; no user action from here on

    expect(await screen.findByRole('button', { name: /claim number/i }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText('Extraction in progress')).not.toBeInTheDocument();
  });
});
