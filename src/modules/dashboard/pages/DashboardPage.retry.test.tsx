import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import authReducer, { setAuthenticatedUser } from '@/store/authSlice';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/document.service', () => ({
  getDashboardDocuments: vi.fn(),
  subscribeToDocumentRepositoryChanges: vi.fn(() => () => undefined),
}));
vi.mock('@/services/analytics.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/analytics.service')>()),
  fetchAnalyticsSummary: vi.fn(),
  fetchTimeseries: vi.fn(),
}));
vi.mock('@/services/monitor.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/monitor.service')>()),
  fetchPipeline: vi.fn(),
}));
vi.mock('@/services/upload.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/upload.service')>()),
  uploadDocument: vi.fn(),
  refreshRepositoryAfterUpload: vi.fn(async () => true),
}));
vi.mock('@/features/review-workspace/api/resolveReviewForDocument', () => ({ resolveReviewIdForDocument: vi.fn(async () => 'R-1') }));

import { getDashboardDocuments } from '@/services/document.service';
import { fetchAnalyticsSummary, fetchTimeseries, type AnalyticsSummary } from '@/services/analytics.service';
import { fetchPipeline } from '@/services/monitor.service';
import { uploadDocument } from '@/services/upload.service';
import { DashboardPage } from './DashboardPage';

const SUMMARY: AnalyticsSummary = {
  range: '7d', documentsToday: 12, documentsYesterday: 9, stpRate: 71, stpRatePrevious: 68, waitingForReview: 4, estimatedReviewMinutes: 12,
  averageTimeToCompleteSeconds: 160, averageTimeToCompleteSecondsPrevious: 172, classifierAccuracy: 97, fieldAccuracy: 93, documentsWithoutCorrections: 64, generatedAt: '',
};
const PIPELINE = ['Ingest', 'Classify', 'Extract', 'Validate', 'Review', 'Export'].map((stage, index) => ({ stage, count: index + 1 }));
const DOCS = [
  { documentId: 'D1', fileName: 'inv.pdf', displayFileName: 'inv.pdf', documentType: 'Invoice', status: 'ReviewRequired', sourceSystem: 'Email', uploadedAtUtc: '2026-11-26T10:00:00Z', confidence: 0.6 },
  { documentId: 'D2', fileName: 'scan.pdf', displayFileName: 'scan.pdf', status: 'Failed', failureReason: 'OCR engine unavailable', confidence: 0 },
  { documentId: 'D3', fileName: 'done.pdf', displayFileName: 'done.pdf', status: 'Completed', confidence: 0.9 },
];

const ROLE_PERMS: Record<string, string[]> = {
  TenantAdmin: ['Review.Read', 'Analytics.Read'],
  DocumentProcessor: [],
  ManualReviewOperator: ['Review.Read', 'Review.Work'],
  SchemaDesigner: ['Schema.Read', 'Schema.Manage', 'Analytics.Read'],
};

beforeEach(() => {
  vi.mocked(getDashboardDocuments).mockReset().mockResolvedValue(DOCS as never);
  vi.mocked(fetchAnalyticsSummary).mockReset().mockResolvedValue(SUMMARY);
  vi.mocked(fetchPipeline).mockReset().mockResolvedValue(PIPELINE as never);
  vi.mocked(fetchTimeseries).mockReset().mockResolvedValue({ metric: 'documents', range: '7d', interval: 'day', points: [{ bucket: '2026-11-25T00:00:00Z', value: 2 }, { bucket: '2026-11-26T00:00:00Z', value: 5 }] });
  vi.mocked(uploadDocument).mockReset();
});

const renderPage = (options: { userName?: string; role?: string } = {}) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  if (options.userName || options.role) {
    const role = options.role ?? 'TenantAdmin';
    store.dispatch(setAuthenticatedUser({ userId: 'u', userName: options.userName ?? 'User', email: 'a@b.c', role, roles: [role], permissions: ROLE_PERMS[role], tenantId: 't', tenantName: 'T' } as never));
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<Provider store={store}><QueryClientProvider client={client}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider></Provider>);
};

describe('Home (S-011)', () => {
  it('shows the error, then reloads the documents when Try again is clicked', async () => {
    vi.mocked(getDashboardDocuments).mockRejectedValueOnce(new Error('Server down')).mockResolvedValueOnce([]);
    renderPage();

    expect(await screen.findByText('Dashboard unavailable')).toBeInTheDocument();
    // The rest of Home still renders while the document list failed (R1.4).
    expect(screen.getByText(/Pipeline right now/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('All clear.')).toBeInTheDocument();
    expect(getDashboardDocuments).toHaveBeenCalledTimes(2);
  });

  it('greets the signed-in user, or plainly without a name', async () => {
    const { unmount } = renderPage({ userName: 'Asha Verma' });
    expect(await screen.findByRole('heading', { name: 'Welcome, Asha Verma' })).toBeInTheDocument();
    unmount();
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Welcome' })).toBeInTheDocument();
  });

  it('shows skeleton KPI cards while loading, then the values with deltas (R1.1-R1.3)', async () => {
    renderPage();
    expect(screen.getAllByTestId('kpi-skeleton')).toHaveLength(4);

    const today = (await screen.findByText('Documents today')).closest('.kpi') as HTMLElement;
    expect(today).toHaveTextContent('12');
    expect(within(today).getByText('▲ 3 vs yesterday')).toHaveAttribute('data-tone', 'up');

    const stp = screen.getByText('Straight-through rate').closest('.kpi') as HTMLElement;
    expect(stp).toHaveTextContent('71%');
    expect(stp).toHaveAttribute('title', 'Completed with no corrections');
    expect(within(stp).getByText('▲ 3 pts this week')).toHaveAttribute('data-tone', 'up');

    expect(screen.getByText('Waiting for review').closest('.kpi')).toHaveTextContent('About 12 min of work');
    const time = screen.getByText('Average time to complete').closest('.kpi') as HTMLElement;
    expect(time).toHaveTextContent('160s');
    expect(within(time).getByText('▼ 12s faster')).toHaveAttribute('data-tone', 'up');
  });

  it('shows "—" when a rate has no data', async () => {
    vi.mocked(fetchAnalyticsSummary).mockResolvedValue({ ...SUMMARY, stpRate: null, stpRatePrevious: null, averageTimeToCompleteSeconds: null });
    renderPage();
    const stp = (await screen.findByText('Straight-through rate')).closest('.kpi') as HTMLElement;
    expect(stp).toHaveTextContent('—');
    expect(stp).toHaveTextContent('No data in this period');
  });

  it('a failed KPI request shows Retry in place of the cards only', async () => {
    vi.mocked(fetchAnalyticsSummary).mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce(SUMMARY);
    renderPage();
    const alert = await screen.findByText(/Today's numbers could not load/);
    expect(screen.getByText('Needs your attention')).toBeInTheDocument();
    await userEvent.click(within(alert.closest('[role="alert"]') as HTMLElement).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Documents today')).toBeInTheDocument();
  });

  it('shows the six stages; links follow the role (R3.2, R3.3)', async () => {
    const { unmount } = renderPage({ role: 'TenantAdmin' });
    const review = await screen.findByRole('link', { name: 'Review: 5 documents' });
    expect(review).toHaveAttribute('href', '/reviews/queue');
    expect(screen.getByRole('link', { name: 'Extract: 3 documents' })).toHaveAttribute('href', '/monitor?tab=transactions&stage=Extract');
    unmount();

    // Document Processor can open Monitor (product decision 2026-11-30) but not Review: stages link to Monitor, Review is not a link.
    renderPage({ role: 'DocumentProcessor' });
    expect(await screen.findByRole('link', { name: 'Extract: 3 documents' })).toHaveAttribute('href', '/monitor?tab=transactions&stage=Extract');
    expect(screen.queryByRole('link', { name: 'Review: 5 documents' })).toBeNull();
  });

  it('lists review and failed documents, with Review only for reviewers (R4)', async () => {
    const { unmount } = renderPage({ role: 'ManualReviewOperator' });
    const list = (await screen.findByText('Needs your attention')).closest('.card') as HTMLElement;
    await within(list).findByText('inv.pdf');
    expect(within(list).getByText(/Invoice · Email/)).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: 'Review inv.pdf' })).toBeInTheDocument();
    expect(within(list).getByText('OCR engine unavailable')).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'View scan.pdf' })).toHaveAttribute('href', '/documents/D2/viewer');
    expect(within(list).queryByText('done.pdf')).toBeNull();
    unmount();

    // Without review access the card is removed and lists no documents.
    renderPage({ role: 'DocumentProcessor' });
    await screen.findByRole('heading', { name: /Welcome/ });
    expect(screen.queryByRole('region', { name: 'Needs your attention' })).toBeNull();
    expect(screen.queryByText('inv.pdf')).toBeNull();
  });

  it('says "All clear." when nothing needs attention', async () => {
    vi.mocked(getDashboardDocuments).mockResolvedValue([DOCS[2]] as never);
    renderPage();
    expect(await screen.findByText('All clear.')).toBeInTheDocument();
  });

  it('documents per day uses the server series for Analytics roles and the local count otherwise (R5)', async () => {
    const { unmount } = renderPage({ role: 'TenantAdmin' });
    await screen.findByText('Documents per day');
    await waitFor(() => expect(fetchTimeseries).toHaveBeenCalledWith('documents', '7d'));
    unmount();
    // A role without this card does not get it, and its data is not requested.
    vi.mocked(fetchTimeseries).mockClear();
    renderPage({ role: 'DocumentProcessor' });
    await screen.findByRole('heading', { name: /Welcome/ });
    expect(screen.queryByRole('region', { name: 'Documents per day' })).toBeNull();
    expect(fetchTimeseries).not.toHaveBeenCalled();
  });
});

describe('Home upload drop zone (R2)', () => {
  it('refuses an unsupported file without sending it and says why', async () => {
    renderPage();
    const input = await screen.findByTestId('home-upload-input');
    await userEvent.upload(input, new File(['x'], 'notes.txt', { type: 'text/plain' }), { applyAccept: false });
    expect(await screen.findByText(/Unsupported file type/)).toBeInTheDocument();
    expect(screen.getByText('notes.txt')).toBeInTheDocument();
    expect(uploadDocument).not.toHaveBeenCalled();
  });

  it('uploads accepted files, confirms, and refreshes Home', async () => {
    vi.mocked(uploadDocument).mockResolvedValue({ message: 'Document uploaded successfully.' } as never);
    renderPage();
    await screen.findByText('Documents today');
    const calls = vi.mocked(fetchAnalyticsSummary).mock.calls.length;
    await userEvent.upload(await screen.findByTestId('home-upload-input'), new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }));
    expect(await screen.findByText(/Document uploaded successfully/)).toBeInTheDocument();
    expect(uploadDocument).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(vi.mocked(fetchAnalyticsSummary).mock.calls.length).toBeGreaterThan(calls));
  });

  it('opens the file picker from the keyboard', async () => {
    renderPage();
    const zone = await screen.findByRole('button', { name: 'Upload documents' });
    const input = screen.getByTestId('home-upload-input') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    zone.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(click).toHaveBeenCalledTimes(2);
  });

  it('lists only PDF, JPG and PNG', async () => {
    renderPage();
    expect(await screen.findByText(/PDF, JPG, PNG\./)).toBeInTheDocument();
    expect(screen.getByTestId('home-upload-input')).toHaveAttribute('accept', '.pdf,.jpg,.jpeg,.png');
  });
});
