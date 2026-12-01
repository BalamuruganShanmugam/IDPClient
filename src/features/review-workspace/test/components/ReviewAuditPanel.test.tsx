// IDP V1 audit panel: field rows (original / current / status / reviewer / time), review events, gating, states, paging.
import { setupServer } from 'msw/node';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { ReviewAuditPanel } from '../../components/ReviewAuditPanel';
import { toReviewEventRows } from '../../fieldReview/auditTrail';
import type { FieldValidationStatus, ReviewAuditEntry } from '../../types/review';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); cleanup(); });
afterAll(() => server.close());

const snap = (fieldValue: string | null, validationStatus: FieldValidationStatus) => ({ fieldValue, validationStatus, locationMetadata: null });
const entry = (o: Partial<ReviewAuditEntry> & { auditId: string }): ReviewAuditEntry => ({
  reviewId: 'R1', tenantId: 't', eventType: 'FieldModified', occurredAt: '2026-11-13T19:30:00Z',
  actor: { id: 'u1', name: 'John', role: 'Reviewer' }, ...o,
} as ReviewAuditEntry);

const tax = entry({
  auditId: 'a1',
  fieldChanges: [{ fieldId: 'f-tax', fieldName: 'Tax', before: snap('$700', 'NeedsReview'), after: snap('$787.50', 'Corrected') }],
});
const approved = entry({ auditId: 'a2', eventType: 'ReviewApproved', occurredAt: '2026-11-13T19:45:00Z', changes: { notes: { before: null, after: 'All good' } } });
const rejected = entry({ auditId: 'a3', eventType: 'ReviewRejected', changes: { reason: { before: null, after: 'Illegible scan' } } });
const locked = entry({ auditId: 'a4', eventType: 'ReviewLocked' });

const page = (items: ReviewAuditEntry[], extra: Record<string, unknown> = {}) => ({ items, totalCount: items.length, page: 1, pageSize: 25, hasMore: false, ...extra });

function renderPanel(permissions = ['Review.Read', 'Review.Audit.Read']) {
  const store = configureStore({ reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer } });
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'n', email: 'e', role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions }));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<Provider store={store}><QueryClientProvider client={qc}><ReviewAuditPanel reviewId="R1" /></QueryClientProvider></Provider>);
}

const serve = (body: unknown, status = 200) => server.use(http.get(reviewApiUrl.audit(':reviewId'), () => HttpResponse.json(body as object, { status })));

describe('ReviewAuditPanel', () => {
  it('shows original, current, status, reviewer and time for a corrected field (brief example)', async () => {
    serve(page([tax]));
    renderPanel();
    const table = await screen.findByRole('table');
    const row = within(table).getByRole('row', { name: /Tax/ });
    const cells = within(row).getAllByRole('cell').map((c) => c.textContent);
    expect(cells.slice(0, 5)).toEqual(['Tax', '$700', '$787.50', 'Corrected', 'John']);
    expect(cells[5]).toMatch(/13-Nov-2026/);
  });

  it('lists review events with V1 wording: approval reads Review Completed, never Approved', async () => {
    serve(page([approved, rejected, locked]));
    renderPanel();
    const events = await screen.findByRole('list', { name: 'Review events' });
    expect(within(events).getByText('Review Completed')).toBeInTheDocument();
    expect(within(events).getByText(/All good/)).toBeInTheDocument();
    expect(within(events).getByText('Rejected')).toBeInTheDocument();
    expect(within(events).getByText(/Illegible scan/)).toBeInTheDocument();
    expect(events.textContent).not.toMatch(/Approved/);
    expect(within(events).getAllByRole('listitem')).toHaveLength(2); // lock events are noise
  });

  it('renders nothing and makes no request without Review.Audit.Read', async () => {
    let calls = 0;
    server.use(http.get(reviewApiUrl.audit(':reviewId'), () => { calls += 1; return HttpResponse.json(page([tax])); }));
    const { container } = renderPanel(['Review.Read']);
    await new Promise((r) => setTimeout(r, 50));
    expect(container).toBeEmptyDOMElement();
    expect(calls).toBe(0);
  });

  it('shows an empty state when nothing was recorded', async () => {
    serve(page([]));
    renderPanel();
    expect(await screen.findByText('No review activity has been recorded yet.')).toBeInTheDocument();
  });

  it('shows an error with Retry that reloads', async () => {
    let fail = true;
    server.use(http.get(reviewApiUrl.audit(':reviewId'), () => (fail ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(page([tax])))));
    renderPanel();
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load the audit trail');
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('pages through the trail with Previous / Next', async () => {
    const seen: string[] = [];
    server.use(http.get(reviewApiUrl.audit(':reviewId'), ({ request }) => {
      const p = new URL(request.url).searchParams.get('page') ?? '1';
      seen.push(p);
      return HttpResponse.json(p === '1' ? page([tax], { hasMore: true }) : page([entry({ ...tax, auditId: 'a9' })], { page: 2 }));
    }));
    renderPanel();
    await screen.findByRole('table');
    const next = screen.getByRole('button', { name: 'Next' });
    await userEvent.click(next);
    await waitFor(() => expect(seen).toContain('2'));
    await waitFor(() => expect(screen.getByText('Page 2')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(screen.getByText('Page 1')).toBeInTheDocument());
  });
});

describe('toReviewEventRows', () => {
  it('maps labels, takes the note from reason before notes and drops lock events', () => {
    const rows = toReviewEventRows([approved, rejected, locked, entry({ auditId: 'a5', eventType: 'ReviewAssigned' })]);
    expect(rows.map((r) => r.label)).toEqual(['Review Completed', 'Rejected', 'Assigned']);
    expect(rows[0].note).toBe('All good');
    expect(rows[1].note).toBe('Illegible scan');
    expect(rows[2].note).toBeNull();
  });
});
