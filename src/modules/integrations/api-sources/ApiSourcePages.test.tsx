import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { ApiSourcesPage } from './ApiSourcesPage';
import { ApiSourceDetailPage } from './ApiSourceDetailPage';

const KEY = 'bdi_TESTKEY0000000000000000000000000000000';
const NEW_KEY = 'bdi_NEWKEY00000000000000000000000000000000';

const source = (over: Record<string, unknown> = {}) => ({
  id: 's1', publicId: 'src_AAAAAAAAAAAAAAAAAAAAAAAA', name: 'AP Invoice API', description: '', endpointPath: '/api/v1/inbound/src_AAAAAAAAAAAAAAAAAAAAAAAA',
  enabled: true, signingEnabled: false, maxFileSizeMb: 50, allowedIpRanges: [], apiKeyLast4: 'Vn3Q', previousApiKeyExpiresOn: null, hmacSecretLast4: null,
  previousHmacSecretExpiresOn: null, createdOn: '2026-11-27T10:00:00Z', updatedOn: '2026-11-27T10:00:00Z', lastReceivedOn: null,
  accepted24h: 4, rejected24h: 1, accepted7d: 9, lastError: null, ...over,
});

let sources: Array<ReturnType<typeof source>> = [];
const calls: Array<{ path: string; body?: unknown }> = [];

const server = setupServer(
  http.get(/\/api\/v1\/api-sources\/settings$/, () => HttpResponse.json({
    publicBaseUrl: 'https://idp.company.com', fileTypes: ['PDF', 'JPG', 'PNG'], maxPagesPerDocument: 500, maxFileSizeMbCeiling: 100, maxIpRanges: 100, signatureWindowSeconds: 300, idempotencyDays: 7,
  })),
  http.get(/\/api\/v1\/api-sources\/([^/]+)\/requests/, () => HttpResponse.json([])),
  http.get(/\/api\/v1\/api-sources\/([^/]+)$/, ({ request }) => {
    const id = new URL(request.url).pathname.split('/').pop();
    const found = sources.find((s) => s.id === id);
    return found ? HttpResponse.json(found) : HttpResponse.json({ title: 'ApiSourceNotFound' }, { status: 404 });
  }),
  http.get(/\/api\/v1\/api-sources$/, () => HttpResponse.json(sources)),
  http.post(/\/api\/v1\/api-sources$/, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    calls.push({ path: 'create', body });
    const created = source({ id: 's2', name: body.name });
    sources = [...sources, created];
    return HttpResponse.json({ source: created, apiKey: KEY, hmacSecret: null }, { status: 201 });
  }),
  http.post(/\/api\/v1\/api-sources\/([^/]+)\/(enable|disable)$/, ({ request }) => {
    calls.push({ path: new URL(request.url).pathname.split('/').slice(-2).join('/') });
    return HttpResponse.json(source());
  }),
  http.delete(/\/api\/v1\/api-sources\/([^/]+)$/, ({ request }) => {
    calls.push({ path: `delete ${new URL(request.url).pathname.split('/').pop()}` });
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(/\/api\/v1\/api-sources\/([^/]+)\/api-key\/regenerate$/, async ({ request }) => {
    calls.push({ path: 'regenerate', body: await request.json() });
    return HttpResponse.json({ source: source({ previousApiKeyExpiresOn: '2026-11-28T10:00:00Z' }), value: NEW_KEY });
  }),
);

function renderAt(path: string, permissions: string[] = ['Integrations.Read', 'Integrations.Manage']) {
  const store = configureStore({ reducer: { auth: authSlice } });
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'U', email: 'u@x.com', role: 'TenantAdmin', roles: ['TenantAdmin'], permissions, tenantId: 't', tenantName: 'T' }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/integrations/api-sources" element={<ApiSourcesPage />} />
            <Route path="/integrations/api-sources/new" element={<ApiSourceDetailPage />} />
            <Route path="/integrations/api-sources/:sourceId" element={<ApiSourceDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => { sources = [source()]; calls.length = 0; });
afterEach(() => { cleanup(); server.resetHandlers(); });
afterAll(() => server.close());

describe('ApiSourcesPage (list)', () => {
  it('lists sources with counts and the full endpoint', async () => {
    renderAt('/integrations/api-sources');
    const table = await screen.findByRole('table', { name: 'REST API sources' });
    expect(within(table).getByText('AP Invoice API')).toBeInTheDocument();
    expect(within(table).getByText('https://idp.company.com/api/v1/inbound/src_AAAAAAAAAAAAAAAAAAAAAAAA')).toBeInTheDocument();
    expect(within(table).getByRole('link', { name: 'Open AP Invoice API' })).toBeInTheDocument();
  });

  it('pauses and deletes a source from the list', async () => {
    renderAt('/integrations/api-sources');
    await userEvent.click(await screen.findByRole('button', { name: 'Pause AP Invoice API' }));
    expect(await screen.findByText(/AP Invoice API paused/)).toBeInTheDocument();
    expect(calls).toContainEqual({ path: 's1/disable' });
    await userEvent.click(screen.getByRole('button', { name: 'Delete AP Invoice API' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).toBeNull();
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete source' });
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(await screen.findByText('AP Invoice API deleted.')).toBeInTheDocument();
    expect(calls).toContainEqual({ path: 'delete s1' });
  });

  it('shows the empty state', async () => {
    sources = [];
    renderAt('/integrations/api-sources');
    expect(await screen.findByText('No REST API sources yet')).toBeInTheDocument();
  });

  it('hides the create button for view-only users', async () => {
    renderAt('/integrations/api-sources', ['Integrations.Read']);
    await screen.findByRole('table', { name: 'REST API sources' });
    expect(screen.queryByRole('button', { name: 'New REST API source' })).toBeNull();
    expect(screen.getByText('View only. Changing sources needs the Integrations.Manage permission.')).toBeInTheDocument();
  });
});

describe('ApiSourceDetailPage', () => {
  it('creates a source, shows the key once and warns before leaving uncopied', async () => {
    const user = userEvent.setup();
    renderAt('/integrations/api-sources/new');
    expect(await screen.findByText('Connection details appear after you save.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Name *'), 'Payroll API');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save & generate credentials' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Save & generate credentials' }));

    const popup = await screen.findByRole('dialog', { name: 'Connection details' });
    expect(within(popup).getByText(KEY)).toBeInTheDocument();
    expect(within(popup).getByText('Copy this API key now. It will not be shown again.')).toBeInTheDocument();
    expect(calls[0]).toEqual({ path: 'create', body: { name: 'Payroll API', description: '', maxFileSizeMb: 50, allowedIpRanges: [], signingEnabled: false } });

    await user.click(within(popup).getByRole('button', { name: 'Done' }));
    expect(await screen.findByRole('heading', { name: 'REST API sources' })).toBeInTheDocument();
  });

  it('returns to the sources list on Cancel', async () => {
    const user = userEvent.setup();
    renderAt('/integrations/api-sources/new');
    await screen.findByText('Connection details appear after you save.');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'REST API sources' })).toBeInTheDocument();
  });

  it('checks a duplicate name before calling the server', async () => {
    const user = userEvent.setup();
    renderAt('/integrations/api-sources/new');
    await screen.findByText('Connection details appear after you save.');
    await user.type(screen.getByLabelText('Name *'), 'ap invoice api');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save & generate credentials' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Save & generate credentials' }));
    expect(await screen.findByText('Another source already uses this name.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('shows masked credentials and no edit controls to view-only users', async () => {
    renderAt('/integrations/api-sources/s1', ['Integrations.Read']);
    expect(await screen.findByText('bdi_••••••••Vn3Q')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Regenerate' })).toBeNull();
  });

  it('regenerates the key with a 24-hour grace period by default', async () => {
    const user = userEvent.setup();
    renderAt('/integrations/api-sources/s1');
    await screen.findByText('bdi_••••••••Vn3Q');
    await user.click(screen.getByRole('button', { name: 'Regenerate' }));
    const dialog = screen.getByRole('dialog', { name: 'Regenerate API key' });
    expect(within(dialog).getByLabelText('Old API key keeps working for')).toHaveValue('OneDay');
    await user.click(within(dialog).getByRole('button', { name: 'Regenerate' }));
    expect(await screen.findByText(NEW_KEY)).toBeInTheDocument();
    expect(calls).toContainEqual({ path: 'regenerate', body: { gracePeriod: 'OneDay' } });
  });
});
