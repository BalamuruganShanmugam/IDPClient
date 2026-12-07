import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/document-repository/documentRepository.queries', () => ({
  useDocumentRepositoryInboxQuery: vi.fn(),
}));

vi.mock('@/modules/document-repository/components/syncfusion', () => ({
  ButtonComponent: ({ children, ...props }: { children?: React.ReactNode; onClick?: () => void; type?: string; cssClass?: string }) => (
    <button type="button" onClick={props.onClick}>{children}</button>
  ),
  ColumnDirective: () => null,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  DropDownListComponent: ({ dataSource = [], value, change, placeholder }: { dataSource?: string[]; value?: string; change?: (args: { value?: string }) => void; placeholder?: string }) => (
    <select aria-label={placeholder} value={value} onChange={(event) => change?.({ value: event.target.value })}>
      {dataSource.map((item) => <option key={item} value={item}>{item}</option>)}
    </select>
  ),
  GridComponent: ({ dataSource = [], recordClick, rowSelected, rowDeselected }: { dataSource?: Array<{ documentId: string; displayFileName: string }>; recordClick?: (args: { data: { documentId: string }; rowData: { documentId: string } }) => void; rowSelected?: (args: { data: unknown }) => void; rowDeselected?: (args: { data: unknown }) => void }) => (
    <div data-testid="repository-grid">
      {dataSource.map((row) => (
        <div key={row.documentId}>
          {rowSelected ? <input type="checkbox" aria-label={`Select ${row.displayFileName}`} onChange={(e) => (e.target.checked ? rowSelected({ data: row }) : rowDeselected?.({ data: row }))} /> : null}
          <button type="button" onClick={() => recordClick?.({ data: row, rowData: row })}>
            {row.displayFileName}
          </button>
        </div>
      ))}
    </div>
  ),
  Inject: () => null,
  Page: () => null,
  Resize: () => null,
  Selection: () => null,
  SkeletonComponent: () => <div data-testid="skeleton" />,
  TextBoxComponent: ({ value, onChange, placeholder }: { value?: string; onChange?: (event: { target: { value: string } }) => void; placeholder?: string }) => (
    <input aria-label={placeholder} value={value} onChange={(event) => onChange?.({ target: { value: event.target.value } })} />
  ),
  Toolbar: () => null,
  ProgressBarComponent: ({ value }: { value: number }) => <progress max={100} value={value} />,
}));

vi.mock('@/services/document.service', async (original) => ({ ...(await original<object>()), reprocessDocuments: vi.fn() }));

import { useDocumentRepositoryInboxQuery } from '@/modules/document-repository/documentRepository.queries';
import { reprocessDocuments } from '@/services/document.service';
import { DocumentRepositoryPage } from './DocumentRepositoryPage';

const mockedQuery = vi.mocked(useDocumentRepositoryInboxQuery);

beforeEach(() => {
  mockedQuery.mockReset();
});

describe('DocumentRepositoryPage', () => {
  it('renders the repository inbox and opens review on row click', async () => {
    mockedQuery.mockReturnValue({
      data: {
        items: [
          {
            documentId: 'DOC-1001',
            displayFileName: 'Invoice-1001.pdf',
            documentType: 'Invoice',
            documentStatus: 'Review Required',
            currentStage: 'Review Workbench',
            progress: 90,
            status: 'Review Required',
            workflowStage: 'Review Workbench',
            confidence: 97,
            source: 'Upload',
            receivedAt: '2026-10-15T08:00:00.000Z',
            uploadedBy: 'Jordan',
            tenantId: 'tenant-1',
            updatedAt: '2026-10-15T08:15:00.000Z',
            repositoryStatus: 'ReviewRequired',
            repositoryConfidenceBand: 'High',
          },
        ],
        totalItems: 1,
        page: 1,
        pageSize: 8,
        pageCount: 1,
        metrics: {
          totalDocuments: 1,
          processingDocuments: 0,
          needsReviewDocuments: 1,
          readyDocuments: 0,
          completedDocuments: 0,
          failedDocuments: 0,
          averageConfidence: 97,
        },
      },
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/repository']}>
        <Routes>
          <Route path="/documents/repository" element={<DocumentRepositoryPage />} />
          <Route path="/documents/:documentId" element={<div>Document details</div>} />
        </Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    expect(screen.getByRole('heading', { name: 'Documents' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Review Required: 1/ })).toBeInTheDocument();
    expect(screen.getByTestId('repository-grid')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Invoice-1001.pdf' }));

    expect(screen.getByText('Document details')).toBeInTheDocument();
  });

  it('reprocesses the selected documents and skips approved ones', async () => {
    const refetch = vi.fn();
    const row = (documentId: string, displayFileName: string, repositoryStatus: string) => ({ documentId, displayFileName, documentType: 'Unknown', status: repositoryStatus, repositoryStatus, confidence: 40, receivedAt: '2026-10-15T08:00:00.000Z', updatedAt: '2026-10-15T08:00:00.000Z' });
    mockedQuery.mockReturnValue({
      data: {
        items: [row('DOC-1', 'Unknown-1.pdf', 'ReviewRequired'), row('DOC-2', 'Approved-2.pdf', 'Completed'), row('DOC-3', 'Failed-3.pdf', 'Failed')],
        totalItems: 3, page: 1, pageSize: 8, pageCount: 1,
        metrics: { totalDocuments: 3, processingDocuments: 0, needsReviewDocuments: 1, readyDocuments: 0, completedDocuments: 1, failedDocuments: 1, averageConfidence: 40 },
      },
      isPending: false, isError: false, error: null, refetch,
    } as never);
    vi.mocked(reprocessDocuments).mockResolvedValue({ queued: ['DOC-1', 'DOC-3'], skipped: [] });
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/repository']}>
        <Routes><Route path="/documents/repository" element={<DocumentRepositoryPage />} /></Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    expect(screen.queryByRole('toolbar', { name: 'Selected documents' })).toBeNull();
    await userEvent.click(screen.getByLabelText('Select Unknown-1.pdf'));
    await userEvent.click(screen.getByLabelText('Select Approved-2.pdf'));
    await userEvent.click(screen.getByLabelText('Select Failed-3.pdf'));
    expect(screen.getByRole('toolbar', { name: 'Selected documents' })).toHaveTextContent('3 selected');

    await userEvent.click(screen.getByRole('button', { name: 'Reprocess' }));
    expect(screen.getByRole('heading', { name: 'Reprocess 2 Documents' })).toBeInTheDocument();
    expect(screen.getByText('1 selected document is approved or still processing and will be skipped.')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Reprocess' }).at(-1)!);

    expect(reprocessDocuments).toHaveBeenCalledWith(['DOC-1', 'DOC-3'], false);
    expect(await screen.findByRole('status')).toHaveTextContent('2 documents are being reprocessed.');
    expect(refetch).toHaveBeenCalled();
    expect(screen.queryByRole('toolbar', { name: 'Selected documents' })).toBeNull();
  });

  it('keeps export UI hidden while the Integration module is incomplete', async () => {
    mockedQuery.mockReturnValue({
      data: { items: [], totalItems: 0, page: 1, pageSize: 8, pageCount: 1, metrics: { totalDocuments: 0, processingDocuments: 0, needsReviewDocuments: 0, readyDocuments: 0, completedDocuments: 0, failedDocuments: 0, averageConfidence: 0 } },
      isPending: false, isError: false, error: null, refetch: vi.fn(),
    } as never);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/repository?export=ExportFailed']}>
        <Routes><Route path="/documents/repository" element={<DocumentRepositoryPage />} /></Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );
    expect(screen.queryByLabelText('Export status')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Export filter' })).toBeNull();
    // A stale ?export= link must not filter by a control the user cannot see.
    expect(mockedQuery).toHaveBeenCalledWith(expect.objectContaining({ exportStatus: 'All' }));
  });
});
