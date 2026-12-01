import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../extraction.queries', () => ({
  useDocumentExtractionQuery: vi.fn(),
  useDocumentLifecycleQuery: vi.fn(),
}));

vi.mock('../components/syncfusion', () => ({
  Badge: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  CardComponent: ({ children }: { children?: React.ReactNode }) => <section>{children}</section>,
  ColumnDirective: () => null,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  ExcelExport: function ExcelExport() { return null; },
  Filter: function Filter() { return null; },
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div data-testid="grid">{children}</div>,
  Inject: () => null,
  Page: function Page() { return null; },
  ProgressBarComponent: ({ value }: { value: number }) => <div role="progressbar">{value}</div>,
  Search: function Search() { return null; },
  Sort: function Sort() { return null; },
}));

import { useDocumentExtractionQuery, useDocumentLifecycleQuery } from '../extraction.queries';
import { ExtractionViewerPage } from './ExtractionViewerPage';

const mockedExtractionQuery = vi.mocked(useDocumentExtractionQuery);
const mockedLifecycleQuery = vi.mocked(useDocumentLifecycleQuery);

beforeEach(() => {
  mockedExtractionQuery.mockReset();
  mockedLifecycleQuery.mockReset();
});

describe('ExtractionViewerPage', () => {
  it('renders the extraction viewer and the first field details', () => {
    mockedExtractionQuery.mockReturnValue({
      data: {
        documentId: 'DOC001',
        documentName: 'InsuranceClaim.pdf',
        documentType: 'InsuranceClaim',
        documentStatus: 'Processing',
        currentStage: 'ExtractionCompleted',
        progress: 85,
        overallConfidence: 96.2,
        extractedAt: '2026-10-15T10:00:00.000Z',
        extractionEngine: 'Bold-IDP',
        extractionVersion: '1.0',
        fields: [
          {
            fieldName: 'Claim Number',
            fieldValue: 'CLM-1001',
            confidence: 99.5,
            pageNumber: 1,
            source: 'OCR',
            validationStatus: 'Pending',
            boundingBoxReference: 'page-1-box-7',
          },
          {
            fieldName: 'Policy Number',
            fieldValue: 'POL-7788',
            confidence: 92.1,
            pageNumber: 1,
            source: 'Template',
            validationStatus: 'Verified',
            boundingBoxReference: 'page-1-box-8',
          },
        ],
      },
      isPending: false,
      isError: false,
      error: null,
    } as never);

    mockedLifecycleQuery.mockReturnValue({
      data: {
        documentId: 'DOC001',
        documentName: 'InsuranceClaim.pdf',
        currentStage: 'ExtractionCompleted',
        documentStatus: 'Processing',
        status: 'Processing',
        progress: 85,
        confidence: 96.2,
        startTime: '2026-10-15T09:55:00.000Z',
        startedAt: '2026-10-15T09:55:00.000Z',
        lastUpdated: '2026-10-15T10:00:00.000Z',
        durationLabel: '5m',
        messages: [],
        stages: [],
        metrics: {
          ocrConfidence: 97,
          classificationConfidence: 94,
          extractionConfidence: 96,
          validationStatus: 'Passed',
        },
      },
      isPending: false,
      isError: false,
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/documents/DOC001/extraction']}>
        <Routes>
          <Route path="/documents/:documentId/extraction" element={<ExtractionViewerPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'InsuranceClaim.pdf' })).toBeInTheDocument();
    expect(screen.getByText('Document DOC001 · InsuranceClaim')).toBeInTheDocument();
    expect(screen.getByText('Claim Number')).toBeInTheDocument();
    expect(screen.getByText('CLM-1001')).toBeInTheDocument();
    expect(screen.getByText('Bounding Box Reference')).toBeInTheDocument();
    expect(screen.getByText('page-1-box-7')).toBeInTheDocument();
    expect(screen.getByText('96.2% overall confidence')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open status/i })).toHaveAttribute('href', '/documents/DOC001/status');
  });

  it('shows an access error when the extraction request is rejected', () => {
    mockedExtractionQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      error: new Error('Request failed with status 401'),
    } as never);

    mockedLifecycleQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
      error: null,
    } as never);

    render(
      <MemoryRouter initialEntries={['/documents/DOC001/extraction']}>
        <Routes>
          <Route path="/documents/:documentId/extraction" element={<ExtractionViewerPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Access denied')).toBeInTheDocument();
    expect(screen.getByText('You do not have permission to view this extraction result.')).toBeInTheDocument();
  });
});
