import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/document-repository/documentWorkspace.queries', () => ({
  useDocumentWorkspaceQuery: vi.fn(),
}));

vi.mock('@/modules/extraction/extraction.queries', () => ({
  useDocumentExtractionQuery: vi.fn(),
}));

import { useDocumentWorkspaceQuery } from '@/modules/document-repository/documentWorkspace.queries';
import { useDocumentExtractionQuery } from '@/modules/extraction/extraction.queries';
import { ReviewWorkbenchPage } from './ReviewWorkbenchPage';

const mockedWorkspaceQuery = vi.mocked(useDocumentWorkspaceQuery);
const mockedExtractionQuery = vi.mocked(useDocumentExtractionQuery);

beforeEach(() => {
  mockedWorkspaceQuery.mockReset();
  mockedExtractionQuery.mockReset();
});

describe('ReviewWorkbenchPage', () => {
  it('renders a review workspace with editable fields and workflow actions', () => {
    mockedWorkspaceQuery.mockReturnValue({
      data: {
        documentId: 'DOC001',
        displayFileName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        documentStatus: 'Review Required',
        currentStage: 'Review Workbench',
        progress: 86,
        confidence: 92,
        source: 'Upload',
        receivedAt: '2026-10-15T09:30:00.000Z',
        uploadedBy: 'John',
        tenantId: 'tenant-1',
        updatedAt: '2026-10-15T09:45:00.000Z',
        pageCount: 3,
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
        documentName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        documentStatus: 'Review Required',
        currentStage: 'Review Workbench',
        progress: 86,
        overallConfidence: 91,
        extractedAt: '2026-10-15T10:00:00.000Z',
        extractionEngine: 'Bold-IDP',
        extractionVersion: '1.0',
        fields: [
          {
            fieldName: 'Vendor Name',
            fieldValue: 'Northwind',
            confidence: 96,
            pageNumber: 1,
            source: 'OCR',
            validationStatus: 'Verified',
            boundingBoxReference: 'page-1-box-1',
          },
          {
            fieldName: 'Invoice Number',
            fieldValue: 'INV-1001',
            confidence: 78,
            pageNumber: 1,
            source: 'OCR',
            validationStatus: 'Verified',
            boundingBoxReference: 'page-1-box-2',
          },
        ],
      },
      isPending: false,
      isError: false,
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/documents/DOC001/review']}>
        <Routes>
          <Route path="/documents/:documentId/review" element={<ReviewWorkbenchPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'invoice-1001.pdf' })).toBeInTheDocument();
    expect(screen.getByText('Document DOC001 · Invoice · Review Required')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open viewer' })).toHaveAttribute('href', '/documents/DOC001/viewer');
    expect(screen.getByRole('link', { name: 'Back to extraction' })).toHaveAttribute('href', '/documents/DOC001/extraction');
    expect(screen.getByLabelText('Vendor Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Invoice Number')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });

  it('saves a draft and records the message', async () => {
    const user = userEvent.setup();

    mockedWorkspaceQuery.mockReturnValue({
      data: {
        documentId: 'DOC001',
        displayFileName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        documentStatus: 'Review Required',
        currentStage: 'Review Workbench',
        progress: 86,
        confidence: 92,
        source: 'Upload',
        receivedAt: '2026-10-15T09:30:00.000Z',
        uploadedBy: 'John',
        tenantId: 'tenant-1',
        updatedAt: '2026-10-15T09:45:00.000Z',
        pageCount: 3,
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
        documentName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        documentStatus: 'Review Required',
        currentStage: 'Review Workbench',
        progress: 86,
        overallConfidence: 91,
        extractedAt: '2026-10-15T10:00:00.000Z',
        extractionEngine: 'Bold-IDP',
        extractionVersion: '1.0',
        fields: [
          {
            fieldName: 'Vendor Name',
            fieldValue: 'Northwind',
            confidence: 96,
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
      <MemoryRouter initialEntries={['/documents/DOC001/review']}>
        <Routes>
          <Route path="/documents/:documentId/review" element={<ReviewWorkbenchPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Vendor Name'), ' Updated');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(screen.getByText('Draft saved successfully.')).toBeInTheDocument();
  });

  it('rejects a document with a reason', async () => {
    const user = userEvent.setup();

    mockedWorkspaceQuery.mockReturnValue({
      data: {
        documentId: 'DOC001',
        displayFileName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        documentStatus: 'Review Required',
        currentStage: 'Review Workbench',
        progress: 86,
        confidence: 92,
        source: 'Upload',
        receivedAt: '2026-10-15T09:30:00.000Z',
        uploadedBy: 'John',
        tenantId: 'tenant-1',
        updatedAt: '2026-10-15T09:45:00.000Z',
        pageCount: 3,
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
        documentName: 'invoice-1001.pdf',
        documentType: 'Invoice',
        documentStatus: 'Review Required',
        currentStage: 'Review Workbench',
        progress: 86,
        overallConfidence: 91,
        extractedAt: '2026-10-15T10:00:00.000Z',
        extractionEngine: 'Bold-IDP',
        extractionVersion: '1.0',
        fields: [
          {
            fieldName: 'Vendor Name',
            fieldValue: 'Northwind',
            confidence: 96,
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
      <MemoryRouter initialEntries={['/documents/DOC001/review']}>
        <Routes>
          <Route path="/documents/:documentId/review" element={<ReviewWorkbenchPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Reject' }));
    await user.type(screen.getByPlaceholderText('Enter the rejection reason'), 'Missing approval signature');
    await user.click(screen.getByRole('button', { name: 'Confirm reject' }));

    expect(screen.getByText('Document rejected.')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
  });
});
