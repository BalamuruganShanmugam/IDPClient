import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import authReducer, { setAuthenticatedUser } from '@/store/authSlice';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/analytics.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/analytics.service')>()),
  fetchTimeseries: vi.fn(),
}));
vi.mock('@/services/monitor.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/monitor.service')>()),
  fetchMonitorOverview: vi.fn(),
  fetchTransactions: vi.fn(),
  fetchErrorLog: vi.fn(),
  downloadErrorLogCsv: vi.fn(),
}));
vi.mock('@/features/history/services/historyApi', () => ({
  getDocumentHistory: vi.fn(async () => [{ documentId: 'doc-1', eventType: 'OcrFailed', category: 'Error', description: 'OCR Failed', performedBy: 'system', timestamp: '2026-11-26T10:00:00Z', source: 'Document' }]),
}));
vi.mock('@/features/review-workspace/api/resolveReviewForDocument', () => ({ resolveReviewIdForDocument: vi.fn(async () => 'R-9') }));

import { fetchTimeseries } from '@/services/analytics.service';
import { downloadErrorLogCsv, fetchErrorLog, fetchMonitorOverview, fetchTransactions } from '@/services/monitor.service';
import { MONITOR_REFRESH_MS } from '@/modules/monitoring/useMonitoringQueries';
import { MonitorPage } from './MonitorPage';
import { AnalyticsPage } from '@/modules/analytics/pages/AnalyticsPage';

const OVERVIEW = {
  generatedAt: '2026-11-26T12:00:00Z',
  rows: [
    { schemaName: 'Invoice Processing', kind: 'Process', queue: 42, throughputPerHour: 118, stpRate: 71, accuracy: 93, health: 'Healthy' },
    { schemaName: 'Bank Statements', kind: 'Process', queue: 300, throughputPerHour: 0, stpRate: null, accuracy: null, health: 'Stuck' },
    { schemaName: 'Document type classifier', kind: 'Classification', queue: 3, throughputPerHour: 140, stpRate: null, accuracy: 97, health: 'Healthy' },
  ],
};
const TX = [
  { documentId: 'doc-1-aaaa-bbbb', displayFileName: 'inv.pdf', schemaName: 'Invoice Processing', documentStatus: 'ReviewRequired', currentStage: 'ExtractionCompleted', uploadedAtUtc: '2026-11-26T10:00:00Z' },
  { documentId: 'doc-2-aaaa-bbbb', displayFileName: 'stmt.pdf', schemaName: 'Bank Statements', documentStatus: 'Processing', currentStage: 'ExtractionProcessing', uploadedAtUtc: '2026-11-26T09:00:00Z' },
];

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

const renderPage = (url = '/monitor', permissions = ['Review.Read', 'Analytics.Read']) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'U', email: 'a@b.c', role: 'ProcessingSupervisor', roles: ['ProcessingSupervisor'], permissions, tenantId: 't', tenantName: 'T' } as never));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Provider store={store}><QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/monitor" element={<MonitorPage />} />
          <Route path="/analytics" element={<><AnalyticsPage /><LocationProbe /></>} />
          <Route path="/reviews/:id/workspace" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider></Provider>,
  );
};

beforeEach(() => {
  vi.mocked(fetchMonitorOverview).mockReset().mockResolvedValue(OVERVIEW as never);
  vi.mocked(fetchTimeseries).mockReset().mockImplementation(async (metric) => ({ metric, range: '6h', interval: 'hour', points: Array.from({ length: 7 }, (_, i) => ({ bucket: `2026-11-26T0${i}:00:00Z`, value: i })) }));
  vi.mocked(fetchTransactions).mockReset().mockResolvedValue(TX as never);
  vi.mocked(fetchErrorLog).mockReset().mockResolvedValue({ items: [{ date: '2026-11-26T10:00:00Z', transactionId: 'doc-1-aaaa-bbbb', transactionName: 'inv.pdf', event: 'Error', schema: 'Invoice Processing', step: 'OCR', description: 'OCR Failed: engine down' }], total: 1, page: 1, pageSize: 25 });
  vi.mocked(downloadErrorLogCsv).mockReset();
});
afterEach(() => vi.useRealTimers());

// Monitor is now part of Analytics: every test starts from an old /monitor URL, so each one also covers the redirect.
describe('Monitor tabs in Analytics (S-011)', () => {
  it('/monitor opens Analytics on Live health with one row per schema, health pills and the last-updated time (R6.1, R6.3, R6.6)', async () => {
    renderPage();
    expect(screen.getByRole('tab', { name: 'Live health' })).toHaveAttribute('aria-selected', 'true');
    const invoice = (await screen.findByRole('button', { name: 'Invoice Processing' })).closest('tr') as HTMLElement;
    expect(invoice).toHaveTextContent('42 / 118');
    expect(invoice).toHaveTextContent('71%');
    expect(within(invoice).getByText('Healthy')).toBeInTheDocument();
    const bank = screen.getByRole('button', { name: 'Bank Statements' }).closest('tr') as HTMLElement;
    expect(within(bank).getByText('Stuck, investigate')).toHaveClass('p-bad');
    expect(bank).toHaveTextContent('—');
    expect(screen.getByText('Document type classifier').closest('tr')).toHaveTextContent('Classification');
    expect(screen.getByText(/Last updated/)).toBeInTheDocument();
  });

  it('shows the three six-hour charts (R6.5)', async () => {
    renderPage();
    for (const title of ['Throughput', 'Queue', 'Average duration (s)']) expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    await waitFor(() => expect(fetchTimeseries).toHaveBeenCalledTimes(3));
    expect(vi.mocked(fetchTimeseries).mock.calls.map((c) => c.slice(0, 2))).toEqual([['throughput', '6h'], ['queue', '6h'], ['duration', '6h']]);
  });

  it('refreshes the overview every 30 seconds (R6.6)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderPage();
    await screen.findByRole('button', { name: 'Invoice Processing' });
    const before = vi.mocked(fetchMonitorOverview).mock.calls.length;
    await vi.advanceTimersByTimeAsync(MONITOR_REFRESH_MS + 100);
    await waitFor(() => expect(vi.mocked(fetchMonitorOverview).mock.calls.length).toBeGreaterThan(before));
  });

  it('a schema row opens Transactions filtered by that schema (R6.4)', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Bank Statements' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/analytics?tab=transactions&schema=Bank+Statements');
    await waitFor(() => expect(fetchTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ schema: 'Bank Statements', page: 1 })));
  });

  it('keeps Transactions filters in the URL and sends them (R7.1, R7.2)', async () => {
    renderPage('/monitor?tab=transactions&stage=Extract');
    await screen.findByText('inv.pdf');
    expect(fetchTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ stage: 'Extract', page: 1, pageSize: 25 }));
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'Failed');
    expect(screen.getByTestId('location')).toHaveTextContent('status=Failed');
    await userEvent.selectOptions(screen.getByLabelText('Period'), '24h');
    expect(screen.getByTestId('location')).toHaveTextContent('period=24h');
    await waitFor(() => expect(fetchTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'Failed', stage: 'Extract', from: expect.any(String) })));
  });

  it('shows Stage, an event log and Open for review (R7.3, R7.4)', async () => {
    renderPage('/monitor?tab=transactions');
    const row = (await screen.findByRole('button', { name: 'inv.pdf' })).closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('Review');
    expect(screen.getByRole('button', { name: 'stmt.pdf' }).closest('tr')).toHaveTextContent('Extract');
    expect(screen.getByRole('button', { name: 'stmt.pdf' }).closest('tr')).toHaveTextContent('View only');

    await userEvent.click(screen.getByRole('button', { name: 'inv.pdf' }));
    const dialog = await screen.findByRole('dialog', { name: 'Event log for inv.pdf' });
    expect(await within(dialog).findByText('OCR Failed')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    await userEvent.click(within(row).getByRole('button', { name: 'Open for review' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/reviews/R-9/workspace'));
  });

  it('hides Open for review without review access', async () => {
    renderPage('/monitor?tab=transactions', ['Analytics.Read']);
    const row = (await screen.findByRole('button', { name: 'inv.pdf' })).closest('tr') as HTMLElement;
    expect(within(row).queryByRole('button', { name: 'Open for review' })).toBeNull();
  });

  it('says so when no transaction matches (R7.5)', async () => {
    vi.mocked(fetchTransactions).mockResolvedValue([]);
    renderPage('/monitor?tab=transactions&status=Rejected');
    expect(await screen.findByText('No transactions match. Try a different filter.')).toBeInTheDocument();
  });

  it('lists errors, searches, filters and opens the event log (R8.1-R8.3)', async () => {
    renderPage('/monitor?tab=errors');
    const row = (await screen.findByText('OCR Failed: engine down')).closest('tr') as HTMLElement;
    expect(within(row).getByText('Error')).toHaveClass('p-bad');
    expect(row).toHaveTextContent('OCR');
    await userEvent.type(screen.getByLabelText('Search errors'), 'engine');
    await waitFor(() => expect(fetchErrorLog).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'engine', page: 1 })));
    await userEvent.selectOptions(screen.getByLabelText('Event'), 'Warning');
    await waitFor(() => expect(fetchErrorLog).toHaveBeenLastCalledWith(expect.objectContaining({ level: 'Warning' })));
    await userEvent.click(within(row).getByRole('button', { name: 'doc-1-aaa' }));
    expect(await screen.findByRole('dialog', { name: 'Event log for inv.pdf' })).toBeInTheDocument();
  });

  it('exports the filtered list and reports truncation or failure (R8.4, R8.5)', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    vi.mocked(downloadErrorLogCsv).mockResolvedValueOnce({ blob: new Blob(['a']), truncated: true, total: 12000 });
    renderPage('/monitor?tab=errors');
    await screen.findByText('OCR Failed: engine down');
    await userEvent.selectOptions(screen.getByLabelText('Event'), 'Error');
    await userEvent.click(screen.getByRole('button', { name: 'Export to CSV' }));
    expect(await screen.findByText(/Export truncated: the newest 10,000 of 12,000 rows/)).toBeInTheDocument();
    expect(downloadErrorLogCsv).toHaveBeenCalledWith(expect.objectContaining({ level: 'Error' }));
    expect(createObjectURL).toHaveBeenCalled();

    vi.mocked(downloadErrorLogCsv).mockRejectedValueOnce(new Error('Server down'));
    await userEvent.click(screen.getByRole('button', { name: 'Export to CSV' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Export failed. Server down');
  });

  it('old /monitor links keep their tab and filters (redirect)', async () => {
    renderPage('/monitor?tab=transactions&stage=Extract&status=Failed');
    await screen.findByText('inv.pdf');
    expect(screen.getByTestId('location')).toHaveTextContent('/analytics?tab=transactions&stage=Extract&status=Failed');
    expect(screen.getByRole('tab', { name: 'Transactions' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens Live health for the old ?tab=overview value', async () => {
    renderPage('/monitor?tab=overview');
    await screen.findByRole('button', { name: 'Invoice Processing' });
    expect(screen.getByTestId('location')).toHaveTextContent('/analytics?tab=health');
  });
});
