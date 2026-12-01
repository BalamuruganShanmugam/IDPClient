import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ExportDrawer } from '../../fieldReview/ExportDrawer';

const base = (status: string) => ({
  id: 'e1', documentId: 'd1', documentName: 'Bill.pdf', status, destination: { id: 'x', name: 'Accounts API' }, mapping: { id: 'm1', version: '3' },
  attempts: 3, maximumAttempts: 3, failureReason: 'Timeout', correlationId: 'corr-1', payloadHash: 'abc123',
  createdOn: '2026-11-16T10:00:00Z', updatedOn: '2026-11-16T10:05:00Z', lastAttemptOn: '2026-11-16T10:05:00Z',
});
let status = 'FailedPermanent';
let retryCalls = 0;
let retryResponse: () => Response = () => HttpResponse.json({ status: 'Queued', attempt: 4 });
const server = setupServer(
  http.get(/\/api\/v1\/exports\/e1$/, () => HttpResponse.json(base(status))),
  http.get(/\/api\/v1\/exports\/e1\/history$/, () => HttpResponse.json({ exportId: 'e1', events: [{ event: 'ExportQueued', timestamp: '2026-11-16T10:00:00Z' }, { event: 'ExportFailed', timestamp: '2026-11-16T10:05:00Z', detail: 'Timeout' }] })),
  http.get(/\/api\/v1\/exports\/e1\/attempts$/, () => HttpResponse.json({
    exportId: 'e1', payloadHash: 'abc123', payloadSnapshot: '{"invoiceNo":"INV-1"}',
    attempts: [{ attemptNumber: 1, result: 'Failed', responseCode: 'Timeout', failureReason: 'Timed out', startedAt: '2026-11-16T10:01:00Z', completedAt: '2026-11-16T10:01:30Z', durationMs: 30000, requestPayload: '{"a":1}', responsePayload: '<script>alert(1)</script>' }],
  })),
  http.post(/\/api\/v1\/exports\/e1\/retry$/, () => { retryCalls += 1; return retryResponse(); }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => { cleanup(); server.resetHandlers(); status = 'FailedPermanent'; retryCalls = 0; retryResponse = () => HttpResponse.json({ status: 'Queued', attempt: 4 }); });
afterAll(() => server.close());

const open = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ExportDrawer exportId="e1" onClose={() => undefined} /></QueryClientProvider>);

describe('ExportDrawer', () => {
  it('shows the summary for the export', async () => {
    open();
    expect(await screen.findByText('Accounts API')).toBeInTheDocument();
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByText('corr-1')).toBeInTheDocument();
  });
  it('lists history events in the server order', async () => {
    open();
    await userEvent.click(await screen.findByRole('tab', { name: 'History' }));
    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('ExportQueued');
    expect(items[1]).toHaveTextContent('ExportFailed');
  });
  it('shows attempts and the payload as plain text (never as HTML)', async () => {
    open();
    await userEvent.click(await screen.findByRole('tab', { name: 'Attempts' }));
    expect(await screen.findByText('Timed out')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Payload' }));
    expect(await screen.findByLabelText('Payload snapshot')).toHaveTextContent('"invoiceNo": "INV-1"');
    expect(document.querySelector('script')).toBeNull();
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
  });
  it('retries a FailedPermanent export once and reports the new attempt', async () => {
    open();
    const button = await screen.findByRole('button', { name: 'Retry' });
    await userEvent.dblClick(button);
    expect(await screen.findByText('Export queued again (attempt 4).')).toBeInTheDocument();
    expect(retryCalls).toBe(1);
  });
  it('shows the server message when retry is refused (409)', async () => {
    retryResponse = () => HttpResponse.json({ title: 'Conflict', detail: 'Only FailedPermanent exports can be retried.', status: 409 }, { status: 409 });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only FailedPermanent exports can be retried.');
  });
  it.each(['Exported', 'Queued', 'Exporting', 'Failed', 'Pending'])('does not offer Retry for %s', async (s) => {
    status = s;
    open();
    await screen.findByText('Accounts API');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull());
  });
});
