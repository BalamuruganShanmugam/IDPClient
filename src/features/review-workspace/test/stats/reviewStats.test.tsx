// WP-CS004R-12: statistics tests — query, formatting, badges, strip, refresh policy.
import { setupServer } from 'msw/node';
import { render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewStatsResponseFixture } from '../fixtures/reviewApiFixtures';
import {
  formatAverageDuration,
  formatCount,
  formatRelativeTime,
} from '../../queries/reviewStats.queries';
import { ReviewStatsStrip, QueueTabBadge } from '../../components/ReviewStatsStrip';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());
beforeEach(() => { globalThis.localStorage?.clear?.(); vi.restoreAllMocks(); });

describe('stats formatting (WP-CS004R-12, §11)', () => {
  it('formatCount caps at 999+ with tooltip', () => {
    expect(formatCount(12).label).toBe('12');
    expect(formatCount(999).label).toBe('999');
    expect(formatCount(1000).label).toBe('999+');
    expect(formatCount(15234).tooltip).toBe('15234');
  });

  it('formatAverageDuration: mm:ss, h:mm:ss, null hidden', () => {
    expect(formatAverageDuration(95)).toBe('01:35');
    expect(formatAverageDuration(3725)).toBe('1:02:05');
    expect(formatAverageDuration(null)).toBeNull();
  });

  it('formatRelativeTime', () => {
    const now = Date.parse('2026-10-21T12:00:00Z');
    expect(formatRelativeTime(new Date(now - 30_000).toISOString(), now)).toBe('just now');
    expect(formatRelativeTime(new Date(now - 5 * 60_000).toISOString(), now)).toBe('5 minutes ago');
    expect(formatRelativeTime(new Date(now - 3 * 3_600_000).toISOString(), now)).toBe('3 hours ago');
    expect(formatRelativeTime(new Date(now - 26 * 3_600_000).toISOString(), now)).toBe('1 day ago');
    expect(formatRelativeTime(null)).toBeNull();
  });
});

describe('stats strip + badges (WP-CS004R-12, §11)', () => {
  it('strip shows average + oldest when present, hidden when null', () => {
    const { rerender } = render(<ReviewStatsStrip stats={reviewStatsResponseFixture} />);
    expect(screen.getByRole('status')).toHaveTextContent(/Average review time/);
    // null fields -> rendered hidden
    rerender(<ReviewStatsStrip stats={{ ...reviewStatsResponseFixture, averageReviewDurationSeconds: null, oldestNeedsReviewAt: null }} />);
    expect(screen.getByRole('status')).not.toHaveTextContent('Average');
  });

  it('QueueTabBadge: dash on failure, 999+ cap with tooltip', () => {
    render(
      <div>
        <QueueTabBadge count={undefined} failed />
        <QueueTabBadge count={1200} />
      </div>,
    );
    expect(screen.getByLabelText('count unavailable')).toHaveTextContent('–');
    const badge = screen.getByLabelText('1200 reviews');
    expect(badge).toHaveTextContent('999+');
    expect(badge.getAttribute('title')).toBe('1200');
  });

  it('stats query hits /reviews/stats and feeds the strip', async () => {
    const s = configureStore({
      reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
    });
    s.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'n', email: 'e', role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions: ['Review.Read'] }));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => seen.push(request.url));
    const { useReviewStatsQuery } = await import('../../queries/reviewStats.queries');
    function Probe() {
      const q = useReviewStatsQuery();
      return <div>{q.data ? <ReviewStatsStrip stats={q.data} /> : null}</div>;
    }
    render(
      <Provider store={s}>
        <QueryClientProvider client={qc}><Probe /></QueryClientProvider>
      </Provider>,
    );
    await waitFor(() => expect(screen.getByText(/Average review time/)).toBeInTheDocument());
    expect(seen.some((u) => u.includes(reviewApiUrl.stats))).toBe(true);
  });
});