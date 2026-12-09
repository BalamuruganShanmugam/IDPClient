import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/document-repository/documentRepository.queries', () => ({
  useDocumentRepositoryInboxQuery: vi.fn(),
}));

vi.mock('@/modules/document-repository/components/syncfusion', async () => {
  const React = await import('react');
  return {
  ButtonComponent: ({ children, ...props }: { children?: React.ReactNode; onClick?: () => void; type?: string; cssClass?: string; disabled?: boolean; 'aria-expanded'?: boolean }) => (
    <button type="button" onClick={props.onClick} disabled={props.disabled} aria-expanded={props['aria-expanded']}>{children}</button>
  ),
  ColumnDirective: () => null,
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  DropDownListComponent: ({ dataSource = [], value, change, placeholder }: { dataSource?: Array<string | { value: string; text: string }>; value?: string; change?: (args: { value?: string }) => void; placeholder?: string }) => (
    <select aria-label={placeholder} value={value} onChange={(event) => change?.({ value: event.target.value })}>
      {dataSource.map((item) => (typeof item === 'string'
        ? <option key={item} value={item}>{item}</option>
        : <option key={item.value} value={item.value}>{item.text}</option>))}
    </select>
  ),
  GridComponent: ({ dataSource = [], recordClick, children }: { dataSource?: Array<{ documentId: string; displayFileName: string }>; recordClick?: (args: { data: { documentId: string }; rowData: { documentId: string } }) => void; children?: React.ReactNode }) => {
    // Render the Actions column's template, like the real grid does per row.
    type Col = { headerText?: string; template?: (row: unknown) => React.ReactNode };
    const columns: Col[] = [];
    const walk = (node: React.ReactNode) => React.Children.forEach(node, (child) => {
      if (!React.isValidElement(child)) return;
      const props = child.props as Col & { children?: React.ReactNode };
      if (props.headerText) columns.push(props);
      if (props.children) walk(props.children);
    });
    walk(children);
    const actions = columns.find((c) => c.headerText === 'Actions');
    const sourceColumn = columns.find((c) => c.headerText === 'Source');
    return (
      <div data-testid="repository-grid">
        {dataSource.map((row) => (
          <div key={row.documentId}>
            <button type="button" onClick={() => recordClick?.({ data: row, rowData: row })}>
              {row.displayFileName}
            </button>
            {sourceColumn?.template ? <span data-testid="source-cell">{sourceColumn.template(row)}</span> : null}
            {actions?.template ? actions.template(row) : null}
          </div>
        ))}
      </div>
    );
  },
  Inject: () => null,
  Page: () => null,
  Resize: () => null,
  Selection: () => null,
  SkeletonComponent: () => <div data-testid="skeleton" />,
  TextBoxComponent: ({ value, onChange, input, placeholder }: { value?: string; onChange?: (event: { target: { value: string } }) => void; input?: (args: { value: string }) => void; placeholder?: string }) => (
    <input aria-label={placeholder} value={value} onChange={(event) => { onChange?.({ target: { value: event.target.value } }); input?.({ value: event.target.value }); }} />
  ),
  Toolbar: () => null,
  ProgressBarComponent: ({ value }: { value: number }) => <progress max={100} value={value} />,
  // The row's More menu: a button plus its items, each item a button that fires select like the real menu.
  DropDownButtonComponent: ({ children, items = [], select, disabled, 'aria-label': label }: { children?: React.ReactNode; items?: Array<{ id: string; text: string; disabled?: boolean; separator?: boolean }>; select?: (args: { item: { id: string; disabled?: boolean } }) => void; disabled?: boolean; 'aria-label'?: string }) => (
    <div role="group" aria-label={label}>
      <button type="button" disabled={disabled}>{children}</button>
      {items.filter((item) => !item.separator).map((item) => (
        <button key={item.id} type="button" disabled={item.disabled} onClick={() => select?.({ item })}>{item.text}</button>
      ))}
    </div>
  ),
};
});

vi.mock('@/services/document.service', async (original) => ({ ...(await original<object>()), reprocessDocuments: vi.fn() }));

import { useDocumentRepositoryInboxQuery } from '@/modules/document-repository/documentRepository.queries';
import { RepositoryApi, reprocessDocuments } from '@/services/document.service';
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

  it('offers Reprocess on the rows it applies to and reprocesses one document', async () => {
    const refetch = vi.fn();
    const row = (documentId: string, displayFileName: string, repositoryStatus: string) => ({ documentId, displayFileName, documentType: 'Unknown', status: repositoryStatus, repositoryStatus, confidence: 40, receivedAt: '2026-10-15T08:00:00.000Z', updatedAt: '2026-10-15T08:00:00.000Z' });
    mockedQuery.mockReturnValue({
      data: {
        items: [row('DOC-1', 'Unknown-1.pdf', 'ReviewRequired'), row('DOC-2', 'Approved-2.pdf', 'Completed'), row('DOC-3', 'Rejected-3.pdf', 'Rejected'), row('DOC-4', 'Failed-4.pdf', 'Failed')],
        totalItems: 4, page: 1, pageSize: 8, pageCount: 1,
        metrics: { totalDocuments: 4, processingDocuments: 0, needsReviewDocuments: 1, readyDocuments: 0, completedDocuments: 1, failedDocuments: 1, averageConfidence: 40 },
      },
      isPending: false, isError: false, error: null, refetch,
    } as never);
    vi.mocked(reprocessDocuments).mockResolvedValue({ queued: ['DOC-1'], skipped: [] });
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/documents/repository']}>
        <Routes><Route path="/documents/repository" element={<DocumentRepositoryPage />} /></Routes>
      </MemoryRouter></QueryClientProvider></Provider>,
    );

    // No top dropdown and no row checkboxes: one button on each row it applies to (in review, processing failed).
    expect(screen.queryByRole('button', { name: 'Reprocess ▾' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Reprocess' })).toHaveLength(2);

    await userEvent.click(screen.getAllByRole('button', { name: 'Reprocess' })[0]);
    expect(screen.getByRole('heading', { name: 'Reprocess Document' })).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Reprocess' }).at(-1)!);

    expect(reprocessDocuments).toHaveBeenCalledWith({ documentIds: ['DOC-1'] }, false);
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

  describe('search, filters, Source column, row menu and automatic refresh', () => {
    const doc = (documentId: string, displayFileName: string, documentType: string, source: string) => ({
      documentId, displayFileName, documentType, schemaName: `${documentType} Processing`, source, status: 'Completed', repositoryStatus: 'Completed',
      confidence: 0.9, receivedAt: '2026-10-15T08:00:00.000Z', updatedAt: '2026-10-15T08:00:00.000Z',
    });
    function LocationProbe() {
      const location = useLocation();
      return <output data-testid="location">{location.search}</output>;
    }
    const renderList = (url = '/documents/repository', refetch = vi.fn()) => {
      mockedQuery.mockReturnValue({
        data: {
          items: [doc('DOC-1', 'Invoice-1.pdf', 'Invoice', 'bold-idp-web'), doc('DOC-2', 'Receipt-2.pdf', 'Receipt', 'EmailInbox')],
          totalItems: 2, page: 1, pageSize: 10, pageCount: 1,
          metrics: { totalDocuments: 2, processingDocuments: 0, needsReviewDocuments: 0, readyDocuments: 0, completedDocuments: 2, failedDocuments: 0, averageConfidence: 90 },
          filterOptions: { documentTypes: ['Invoice', 'Receipt'], schemaNames: ['Invoice Processing', 'Receipt Processing'], sources: ['bold-idp-web', 'EmailInbox'] },
        },
        isPending: false, isError: false, error: null, refetch,
      } as never);
      render(
        <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}>
          <Routes><Route path="/documents/repository" element={<><DocumentRepositoryPage /><LocationProbe /></>} /></Routes>
        </MemoryRouter></QueryClientProvider></Provider>,
      );
      return refetch;
    };

    it('the search box writes the existing ?q= search, which the list query uses', async () => {
      renderList();
      await userEvent.type(screen.getByLabelText('Search by name, type, schema or ID'), 'inv');
      expect(screen.getByTestId('location')).toHaveTextContent('q=inv');
      await waitFor(() => expect(mockedQuery).toHaveBeenLastCalledWith(expect.objectContaining({ searchText: 'inv', page: 1 })));
    });

    it('opens a ?q= link with the search box already filled', () => {
      renderList('/documents/repository?q=receipt');
      expect(screen.getByLabelText('Search by name, type, schema or ID')).toHaveValue('receipt');
    });

    it('Filters opens Type, Schema and Source; choosing one writes the existing URL filter and resets the page', async () => {
      renderList('/documents/repository?page=2');
      expect(screen.queryByRole('group', { name: 'Document filters' })).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
      const panel = screen.getByRole('group', { name: 'Document filters' });
      const sourceSelect = within(panel).getByLabelText('Source');
      expect(within(sourceSelect).getAllByRole('option').map((o) => o.textContent)).toEqual(['All sources', 'Web upload', 'Email']);
      await userEvent.selectOptions(sourceSelect, 'EmailInbox');
      expect(screen.getByTestId('location')).toHaveTextContent('?source=EmailInbox');
      await userEvent.selectOptions(within(panel).getByLabelText('Type'), 'Invoice');
      expect(screen.getByTestId('location')).toHaveTextContent('source=EmailInbox&type=Invoice');
      expect(mockedQuery).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'EmailInbox', documentType: 'Invoice' }));
      expect(screen.getByRole('button', { name: 'Filters (2)' })).toBeInTheDocument();
      await userEvent.click(within(panel).getByRole('button', { name: 'Clear filters' }));
      expect(screen.getByTestId('location')).toHaveTextContent(/^$/);
    });

    it('a link that carries a filter opens the Filters panel with it selected', () => {
      renderList('/documents/repository?schema=Receipt+Processing');
      expect(within(screen.getByRole('group', { name: 'Document filters' })).getByLabelText('Schema')).toHaveValue('Receipt Processing');
    });

    it('shows each document\'s source by name', () => {
      renderList();
      expect(screen.getAllByTestId('source-cell').map((cell) => cell.textContent)).toEqual(['Web upload', 'Email']);
    });

    it('has no Refresh button (the list refreshes itself) and no Pages column', () => {
      renderList();
      expect(screen.queryByRole('button', { name: /refresh/i })).toBeNull();
      expect(screen.queryByText('Pages')).toBeNull();
    });

    it('every row has a More menu that downloads the original file or the extracted data, without opening the document', async () => {
      const download = vi.spyOn(RepositoryApi, 'downloadDocument').mockResolvedValue();
      const exportData = vi.spyOn(RepositoryApi, 'exportDocumentData').mockResolvedValue();
      renderList();
      const menu = screen.getByRole('group', { name: 'More actions for Invoice-1.pdf' });
      await userEvent.click(within(menu).getByRole('button', { name: 'Download original file' }));
      expect(download).toHaveBeenCalledWith('DOC-1', 'Invoice-1.pdf');
      await userEvent.click(within(menu).getByRole('button', { name: 'Download data (Excel)' }));
      expect(exportData).toHaveBeenCalledWith('DOC-1', 'xlsx', 'Invoice-1');
      expect(screen.getByTestId('location')).toHaveTextContent(/^$/);
    });

    it('shows a download error in the notice line', async () => {
      vi.spyOn(RepositoryApi, 'exportDocumentData').mockRejectedValue(new Error('This document has no data to export yet.'));
      renderList();
      const menu = screen.getByRole('group', { name: 'More actions for Receipt-2.pdf' });
      await userEvent.click(within(menu).getByRole('button', { name: 'Download data (JSON)' }));
      expect(await screen.findByText('This document has no data to export yet.')).toBeInTheDocument();
    });

    it('keeps the status filters as buttons with their counts', async () => {
      renderList();
      await userEvent.click(screen.getByRole('button', { name: 'Completed: 2' }));
      expect(screen.getByTestId('location')).toHaveTextContent('status=Completed');
    });
  });
});
