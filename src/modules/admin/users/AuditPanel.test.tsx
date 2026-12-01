import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuditPanel } from './AuditPanel';
import type { AuditEvent } from './userAdmin.service';

const event = (n: number, category = 'User'): AuditEvent => ({
  id: `e-${n}`, occurredOn: '2026-11-25T09:00:00Z', category, action: `Action ${n}`, actorName: 'John',
  targetType: 'User', targetName: n === 1 ? '' : `Target ${n}`, details: null,
});

let requests: URL[];
let total: number;
let fail: boolean;
const server = setupServer(
  http.get(/\/api\/v1\/admin\/audit-logs/, ({ request }) => {
    const url = new URL(request.url);
    requests.push(url);
    if (fail) return HttpResponse.json({ title: 'Error', status: 500, detail: 'Audit store unavailable.' }, { status: 500 });
    const category = url.searchParams.get('category') ?? 'User';
    const page = Number(url.searchParams.get('page'));
    return HttpResponse.json({ items: total === 0 ? [] : [event(page, category)], page, pageSize: 50, total });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => { requests = []; total = 1; fail = false; });

function renderPanel() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuditPanel />
    </QueryClientProvider>,
  );
}

describe('Admin > Audit', () => {
  it('lists events and shows a dash for an empty target', async () => {
    renderPanel();
    expect(await screen.findByText('Action 1')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('1 event')).toBeInTheDocument();
    expect(requests[0].searchParams.get('category')).toBeNull();
    expect(requests[0].searchParams.get('pageSize')).toBe('50');
  });

  it('shows an empty state', async () => {
    total = 0;
    renderPanel();
    expect(await screen.findByText('No events yet.')).toBeInTheDocument();
  });

  it('filters by category and pages through results', async () => {
    total = 120;
    renderPanel();
    await screen.findByText('Page 1 of 3');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Action 2')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'Security');
    await screen.findByText('Page 1 of 3');
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('category')).toBe('Security'));
    expect(requests.at(-1)?.searchParams.get('page')).toBe('1');
  });

  it('shows the server error', async () => {
    fail = true;
    renderPanel();
    expect(await screen.findByRole('alert')).toHaveTextContent('Audit store unavailable.');
  });
});
