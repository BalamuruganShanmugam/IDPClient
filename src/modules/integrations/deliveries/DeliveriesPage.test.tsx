import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DeliveriesPage } from './DeliveriesPage';

const row = (n: number, status: string) => ({ id: `e${n}`, documentId: `d${n}`, documentName: `Doc-${n}.pdf`, status, destinationName: 'Accounts API', attempts: n, createdOn: '2026-11-16T10:00:00Z', updatedOn: '2026-11-16T10:05:00Z' });
const seen: string[] = [];
let listResponse = () => HttpResponse.json({ items: [row(1, 'Exported'), row(2, 'FailedPermanent')], page: 1, pageSize: 10, total: 2 });
const server = setupServer(
  http.get(/\/api\/v1\/exports\/monitoring$/, () => HttpResponse.json({ health: { status: 0 }, metrics: { exportCount: 10, successCount: 8, failureCount: 2, retryCount: 1, successRate: 0.8, averageDeliveryDurationMs: 420, lastSuccess: null, lastFailure: null } })),
  http.get(/\/api\/v1\/exports\/e2$/, () => HttpResponse.json({ ...row(2, 'FailedPermanent'), destination: { name: 'Accounts API' }, mapping: {}, maximumAttempts: 3 })),
  http.get(/\/api\/v1\/exports$/, ({ request }) => { seen.push(new URL(request.url).search); return listResponse(); }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => { cleanup(); server.resetHandlers(); seen.length = 0; listResponse = () => HttpResponse.json({ items: [row(1, 'Exported'), row(2, 'FailedPermanent')], page: 1, pageSize: 10, total: 2 }); });
afterAll(() => server.close());

const open = (path = '/integrations/deliveries') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/integrations/deliveries" element={<DeliveriesPage />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);

describe('Deliveries page', () => {
  it('lists exports and shows the monitoring summary', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Deliveries' });
    expect(within(table).getByText('Doc-1.pdf')).toBeInTheDocument();
    expect(within(table).getByText('Doc-2.pdf')).toBeInTheDocument();
    const monitoring = await screen.findByLabelText('Delivery monitoring');
    expect(await within(monitoring).findByText('Healthy')).toBeInTheDocument();
    expect(within(monitoring).getByText('80%')).toBeInTheDocument();
  });
  it('sends the status filter to the server and keeps it in the URL', async () => {
    open('/integrations/deliveries?status=FailedPermanent');
    await screen.findByRole('table', { name: 'Deliveries' });
    expect(seen.some((search) => search.includes('status=FailedPermanent'))).toBe(true);
    expect(screen.getByRole('button', { name: 'Failed permanently' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('opens the drawer for a row', async () => {
    open();
    const rows = await screen.findAllByRole('button', { name: 'View details' });
    await userEvent.click(rows[1]);
    expect(await screen.findByRole('dialog', { name: 'Export details' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
  it('shows an empty state with no exports', async () => {
    listResponse = () => HttpResponse.json({ items: [], page: 1, pageSize: 10, total: 0 });
    open();
    expect(await screen.findByText('No deliveries yet')).toBeInTheDocument();
  });
  it('shows an error with Try again when the list fails', async () => {
    listResponse = () => HttpResponse.json({ title: 'Down', detail: 'Server error' }, { status: 500 });
    open();
    expect(await screen.findByText('Deliveries unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
