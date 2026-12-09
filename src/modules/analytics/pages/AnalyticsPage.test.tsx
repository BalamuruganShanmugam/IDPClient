import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/analytics.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/analytics.service')>()),
  fetchAnalyticsSummary: vi.fn(),
  fetchTimeseries: vi.fn(),
  fetchCorrections: vi.fn(),
  fetchSources: vi.fn(),
}));

import { fetchAnalyticsSummary, fetchCorrections, fetchSources, fetchTimeseries, type AnalyticsSummary } from '@/services/analytics.service';
import { AnalyticsPage } from './AnalyticsPage';

const SUMMARY: AnalyticsSummary = {
  range: '7d', documentsToday: 0, documentsYesterday: 0, stpRate: 71, stpRatePrevious: null, waitingForReview: 0, estimatedReviewMinutes: 0,
  averageTimeToCompleteSeconds: null, averageTimeToCompleteSecondsPrevious: null, classifierAccuracy: 97, fieldAccuracy: 93.5, documentsWithoutCorrections: null, generatedAt: '',
};

beforeEach(() => {
  vi.mocked(fetchAnalyticsSummary).mockReset().mockResolvedValue(SUMMARY);
  vi.mocked(fetchTimeseries).mockReset().mockResolvedValue({ metric: 'stp', range: '7d', interval: 'day', points: [{ bucket: '2026-11-25T00:00:00Z', value: 60 }, { bucket: '2026-11-26T00:00:00Z', value: 71 }] });
  vi.mocked(fetchCorrections).mockReset().mockResolvedValue([
    { fieldName: 'InvoiceNumber', displayName: 'Invoice Number', correctedCount: 31, reviewCount: 100, share: 31 },
    { fieldName: 'Tax', displayName: 'Tax', correctedCount: 18, reviewCount: 100, share: 18 },
    { fieldName: 'Vendor', displayName: 'Vendor', correctedCount: 4, reviewCount: 100, share: 4 },
  ]);
  vi.mocked(fetchSources).mockReset().mockResolvedValue([{ source: 'Email', count: 46, share: 46 }, { source: 'Web upload', count: 54, share: 54 }]);
});

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

const renderPage = (url = '/analytics') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/analytics" element={<><AnalyticsPage /><LocationProbe /></>} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

const kpi = (label: string) => screen.getByText(label).closest('.kpi') as HTMLElement;

describe('Analytics (S-011)', () => {
  it('defaults to the last 7 days and shows the four KPIs, with "—" for no data (R9.1, R9.7, R9.8)', async () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Last 7 days' })).toHaveAttribute('aria-pressed', 'true');
    await screen.findByText('STP rate');
    expect(kpi('STP rate')).toHaveTextContent('71%');
    expect(kpi('STP rate')).toHaveAttribute('title', 'Completed with no corrections');
    expect(kpi('Classifier accuracy')).toHaveTextContent('97%');
    expect(kpi('Field extraction accuracy')).toHaveTextContent('93.5%');
    expect(kpi('Documents without corrections')).toHaveTextContent('—');
    expect(kpi('Documents without corrections')).toHaveTextContent('No data in this period');
  });

  it('switching to 30 days reloads every card and chart (R9.2)', async () => {
    renderPage();
    await screen.findByText('STP rate');
    await userEvent.click(screen.getByRole('button', { name: 'Last 30 days' }));
    await waitFor(() => {
      expect(fetchAnalyticsSummary).toHaveBeenLastCalledWith('30d');
      expect(fetchTimeseries).toHaveBeenLastCalledWith('stp', '30d');
      expect(fetchCorrections).toHaveBeenLastCalledWith('30d');
      expect(fetchSources).toHaveBeenLastCalledWith('30d');
    });
    expect(screen.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('draws the STP line, the correction bars with colour thresholds and the source donut (R10.1-R10.3)', async () => {
    const { container } = renderPage();
    expect(await screen.findByText('Invoice Number')).toBeInTheDocument();
    const bars = Array.from(container.querySelectorAll('rect')).map((r) => r.getAttribute('fill'));
    expect(bars).toEqual(['var(--bad)', 'var(--warn)', 'var(--accent)']);
    const donut = screen.getByRole('heading', { name: 'Documents by source' }).closest('.card') as HTMLElement;
    expect(within(donut).getByText('Email')).toBeInTheDocument();
    expect(within(donut).getByText('54%')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'STP rate over time (%)' }).closest('.card')?.querySelector('svg')).not.toBeNull();
  });

  it('shows empty states in place of charts without data (R10.4)', async () => {
    vi.mocked(fetchTimeseries).mockResolvedValue({ metric: 'stp', range: '7d', interval: 'day', points: [{ bucket: '2026-11-26T00:00:00Z', value: 0 }] });
    vi.mocked(fetchCorrections).mockResolvedValue([]);
    vi.mocked(fetchSources).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No finished documents in this period.')).toBeInTheDocument();
    expect(await screen.findByText('No corrections in this period.')).toBeInTheDocument();
    expect(await screen.findByText('No documents received in this period.')).toBeInTheDocument();
  });

  it('a failed chart shows Retry without hiding the KPIs', async () => {
    vi.mocked(fetchSources).mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce([{ source: 'API', count: 1, share: 100 }]);
    renderPage();
    const alert = await screen.findByText(/This chart could not load/);
    expect(screen.getByText('STP rate')).toBeInTheDocument();
    await userEvent.click(within(alert.closest('[role="alert"]') as HTMLElement).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('API')).toBeInTheDocument();
  });

  it('opens on Insights with the Live health, Transactions and Errors tabs next to it', async () => {
    renderPage();
    expect(screen.getByRole('tab', { name: 'Insights' })).toHaveAttribute('aria-selected', 'true');
    for (const name of ['Live health', 'Transactions', 'Errors']) expect(screen.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'false');
    await screen.findByText('STP rate');
  });

  it('keeps the range in the URL, so it survives a reload or a tab switch', async () => {
    renderPage('/analytics?range=30d');
    expect(screen.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(fetchAnalyticsSummary).toHaveBeenLastCalledWith('30d'));
    await userEvent.click(screen.getByRole('button', { name: 'Last 7 days' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/analytics$/);
  });
});
