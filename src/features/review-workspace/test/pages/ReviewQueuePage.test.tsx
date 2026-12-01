// WP-CS004R-05: Review Queue page tests (data flow, tabs, pagination, permissions, legacy route preserved).
// Syncfusion components are mocked per repo convention (real Syncfusion controls do not
// fully render under jsdom: window.getComputedStyle(elt, pseudo) is unimplemented).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setupServer } from 'msw/node';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { http, HttpResponse } from 'msw';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewQueueResponseFixture } from '../fixtures/reviewApiFixtures';

vi.mock('../../components/syncfusion', () => ({
  CardComponent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  GridComponent: ({ dataSource = [] }: { dataSource?: Array<Record<string, unknown>> }) => (
    <div data-testid="review-queue-grid">
      {dataSource.map((row, i) => (
        <div key={i} data-testid="grid-row">
          <span>{String(row.name)}</span>
          {/* Mock mirrors the production template columns so view-model mapping is asserted. */}
          <span>{String(row.reason ?? '')}</span>
          <span>{'confidencePct' in row ? `${String(row.confidencePct)}%` : ''}</span>
          <span>{String(row.status)}</span>
          <span>{String(row.id)}</span>
          <span>{row.assignee ? String(row.assignee) : 'Unassigned'}</span>
        </div>
      ))}
    </div>
  ),
  ColumnDirective: ({ template, field }: { template?: (row: Record<string, unknown>) => React.ReactNode; field?: string }) => (
    <span>{field ?? ''}{template ? '' : ''}</span>
  ),
  ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Inject: () => null,
  Page: {}, Sort: {}, Resize: {},
  SkeletonComponent: ({ width = '100%', height = '20px' }: { width?: string; height?: string }) => (
    <div data-testid="skeleton" style={{ width, height }} />
  ),
  ButtonComponent: ({ children, onClick, disabled }: { children?: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button type="button" disabled={disabled} onClick={onClick}>{children}</button>
  ),
}));


vi.mock('@syncfusion/ej2-react-notifications', () => ({
  SkeletonComponent: () => <div data-testid="skeleton" />,
}));

const server = setupServer(...reviewApiHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const queueUrl = reviewApiUrl.queue;

const user = (permissions: string[]) => ({
  userId: 'u1', userName: 'R', email: 'r@e.com', role: 'Reviewer',
  tenantId: 't1', tenantName: 'Acme', permissions,
});

function renderQueue(permissions: string[] = ['Review.Read']) {
  const s = configureStore({ reducer: { auth: authSlice } });
  s.dispatch(setAuthenticatedUser(user(permissions)));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Provider store={s}>
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ReviewQueuePageLazy />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

let ReviewQueuePageLazy: typeof import('../../pages/ReviewQueuePage').ReviewQueuePage;

beforeEach(async () => {
  globalThis.localStorage?.clear?.();
  ({ ReviewQueuePage: ReviewQueuePageLazy } = await import('../../pages/ReviewQueuePage'));
});

describe('ReviewQueuePage (WP-CS004R-05)', () => {
  it('does not render the Classification, Extraction and Review Progress columns (hidden until ready)', async () => {
    // The column definitions are the unit under test, so read them from the source: they must stay commented out.
    const source = readFileSync(resolve(__dirname, '../../pages/ReviewQueuePage.tsx'), 'utf8');
    const live = source.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    for (const field of ['classificationConfidencePct', 'extractionConfidencePct', 'reviewProgress']) {
      expect(live).not.toContain(`<ColumnDirective field="${field}"`);
      expect(source).toContain(`field="${field}"`); // kept, only commented out
    }
    expect(live).toContain('<ColumnDirective\n                    field="confidencePct"');
  });

  it('denies without Review.Read (§9.4: hidden, and page-level message)', () => {
    renderQueue([]);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to view the review queue.');
  });

  it('renders queue items mapped through the view model', async () => {
    renderQueue(['Review.Read']);
    expect(await screen.findByText('invoice-1001.pdf')).toBeInTheDocument();
    // Grid rows carry the mapped view-model values (reason label, confidence %, status).
    const grid = screen.getByTestId('review-queue-grid');
    await waitFor(() => {
      expect(grid).toHaveTextContent('Low Confidence');
      expect(grid).toHaveTextContent('62%');
    });
  });

  it('renders every item the server returns for the Needs Review chip, with no client-side filtering', async () => {
    const seen: URL[] = [];
    server.use(http.get(queueUrl, ({ request }) => {
      seen.push(new URL(request.url));
      const base = reviewQueueResponseFixture.items[0];
      const items = [
        { ...base, reviewId: 'r-1', documentName: 'Invoice.pdf', confidence: 0.8, reviewStatus: 'NeedsReview' as const },
        { ...base, reviewId: 'r-2', documentName: 'SmartDataExtractorSampleDocument.pdf', confidence: 0, reviewStatus: 'NeedsReview' as const },
      ];
      return HttpResponse.json({ ...reviewQueueResponseFixture, items, totalCount: 2, hasMore: false });
    }));
    try {
      renderQueue(['Review.Read']);
      const grid = await screen.findByTestId('review-queue-grid');
      await waitFor(() => expect(screen.getAllByTestId('grid-row')).toHaveLength(2));
      expect(grid).toHaveTextContent('Invoice.pdf');
      expect(grid).toHaveTextContent('SmartDataExtractorSampleDocument.pdf');
      expect(screen.getByText('Showing 1-2 of 2 documents')).toBeInTheDocument();
      // The default chip asks the server for NeedsReview only; the client adds no other filter.
      const listCall = seen.find((url) => url.searchParams.get('pageSize') === '10');
      expect(listCall?.searchParams.getAll('status')).toEqual(['NeedsReview']);
      expect(listCall?.searchParams.has('search')).toBe(false);
      expect(listCall?.searchParams.has('assignedTo')).toBe(false);
    } finally {
      server.resetHandlers();
    }
  });

  it('shows the chip count and the rows from the same server total', async () => {
    server.use(http.get(queueUrl, ({ request }) => {
      const size = Number(new URL(request.url).searchParams.get('pageSize'));
      const base = reviewQueueResponseFixture.items[0];
      const all = [
        { ...base, reviewId: 'r-1', documentName: 'Invoice.pdf', reviewStatus: 'NeedsReview' as const },
        { ...base, reviewId: 'r-2', documentName: 'Second.pdf', reviewStatus: 'NeedsReview' as const },
      ];
      return HttpResponse.json({ ...reviewQueueResponseFixture, items: all.slice(0, size), totalCount: 2 });
    }));
    try {
      renderQueue(['Review.Read']);
      await waitFor(() => expect(screen.getAllByTestId('grid-row')).toHaveLength(2));
      await waitFor(() => expect(screen.getByRole('tab', { name: /Needs Review/ })).toHaveTextContent('2'));
    } finally {
      server.resetHandlers();
    }
  });

  it('sends tab status filter + pagination params per §21.2', async () => {
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => seen.push(request.url));
    renderQueue(['Review.Read']);
    await screen.findByText('invoice-1001.pdf');
    fireEvent.click(screen.getByRole('tab', { name: /Completed/ }));
    await waitFor(() => expect(seen.some((u) => u.includes('status=Approved'))).toBe(true));
    expect(seen.some((u) => u.includes('pageSize=10'))).toBe(true);
  });

  it('My Work chip sends assignedTo=me (H03: My Work)', async () => {
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => seen.push(request.url));
    renderQueue(['Review.Read']);
    await screen.findByText('invoice-1001.pdf');
    fireEvent.click(screen.getByRole('tab', { name: /My Work/ }));
    await waitFor(() => expect(seen.some((u) => u.includes('assignedTo=me'))).toBe(true));
  });

  it('uses a single repository-style pager and no generated grid artifacts', async () => {
    const { container } = renderQueue(['Review.Read']);
    await screen.findByText('invoice-1001.pdf');
    expect(screen.getByText(/Showing 1-\d+ of \d+ documents/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Previous' })).toHaveLength(1);
    expect(container.innerHTML).not.toContain('grid_');
    expect(container.innerHTML).not.toContain('_header_table');
  });

  it('shows an inline error with Retry on API failure', async () => {
    server.use(http.get(queueUrl, () => HttpResponse.json({ type: 'about:blank', title: 'Forbidden', status: 403 }, { status: 403 })));
    renderQueue(['Review.Read']);
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
    server.resetHandlers();
  });

  it('preserves the legacy /review/queue processing-monitor route registration', async () => {
    const { AppRoutes } = await import('@/app/routing/RouteConstants');
    expect(AppRoutes.reviewQueue).toBe('/review/queue');
    expect(AppRoutes.reviewsQueue).toBe('/reviews/queue');
    const routesSrc = (await import('fs')).readFileSync('src/app/routing/routes.tsx', 'utf-8');
    expect(routesSrc).toContain(`<Route path={AppRoutes.reviewQueue} element={<ProcessingStatusPage />} />`);
    expect(routesSrc).toContain(`<Route path={AppRoutes.reviewsQueue} element={<ReviewQueuePage />} />`);
  });
});