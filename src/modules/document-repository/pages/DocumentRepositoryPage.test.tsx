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

vi.mock('@/services/document.service', async (original) => ({ ...(await original<object>()), reprocessDocuments: vi.fn(), getReprocessCandidateCount: vi.fn() }));

import { useDocumentRepositoryInboxQuery } from '@/modules/document-repository/documentRepository.queries';
import { getReprocessCandidateCount, reprocessDocuments } from '@/services/document.service';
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

  it('reprocesses a group from the Reprocess menu instead of row checkboxes', async () => {
    const refetch = vi.fn();
    mockedQuery.mockReturnValue({
      data: {
        items: [{ documentId: 'DOC-1', displayFileName: 'Unknown-1.pdf', documentType: 'Unknown', status: 'ReviewRequired', repositoryStatus: 'ReviewRequired', confidence: 40, receivedAt: '2026-10-15T08:00:00.000Z', updatedAt: '2026-10-15T08:00:00.000Z' }],
        totalItems: 1, page: 1, pageSize: 8, pageCount: 1,
        metrics: { totalDocuments: 1, processingDocuments: 0, needsReviewDocuments: 1, readyDocuments: 0, completedDocuments: 0, failedDocuments: 0, averageConfidence: 40 },
      },
      isPending: false, isError: false, error: null, refetch,
    } as never);
    vi.mocked(getReprocessCandidateCount).mockResolvedValue(1);
    vi.mocked(reprocessDocuments).mockResolvedValue({ queued: ['DOC-1'], skipped: [] });
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/repository']}>
        <Routes><Route path="/documents/repository" element={<DocumentRepositoryPage />} /></Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    expect(screen.queryByRole('checkbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Reprocess ▾' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Unclassified Documents/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Reprocess' }));

    expect(reprocessDocuments).toHaveBeenCalledWith({ scope: 'unclassified' }, false);
    expect(await screen.findByText('1 document is being reprocessed.')).toBeInTheDocument();
    expect(refetch).toHaveBeenCalled();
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
