import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { WatchedFoldersPage } from './WatchedFoldersPage';

const folder = (over: Record<string, unknown> = {}) => ({
  id: 'f1', name: 'Scanner inbox', path: 'D:\\BoldIdpIntake\\Scanner', includeSubfolders: false, fileTypes: ['PDF', 'JPG', 'PNG'], namePattern: null,
  settleSeconds: 30, afterImport: 'Move', processedFolder: 'Processed', failedFolder: 'Failed', maxRetries: 3, pollIntervalMinutes: 5, enabled: true,
  status: 'Active', connectionError: null, lastCheckedOn: '2026-11-24T09:42:00Z', importedToday: 4, createdOn: '2026-11-20T10:00:00Z', updatedOn: '2026-11-20T10:00:00Z', ...over,
});

let folders = [folder(), folder({ id: 'f2', name: 'AP drop', path: 'D:\\BoldIdpIntake\\AP', status: 'NeedsAttention', connectionError: 'Folder not found. It may have been renamed or removed.' })];
let enabled = true;
let listFails = false;
const calls: Array<{ method: string; path: string; body?: unknown }> = [];

const server = setupServer(
  http.get(/\/api\/v1\/folder-sources\/settings$/, () => HttpResponse.json({ enabled, allowedRoots: enabled ? ['D:\\BoldIdpIntake'] : [], fileTypes: ['PDF', 'JPG', 'PNG'], maxFileSizeMb: 100 })),
  http.get(/\/api\/v1\/folder-sources\/browse/, ({ request }) => {
    const path = new URL(request.url).searchParams.get('path');
    return path
      ? HttpResponse.json({ path, parent: null, folders: [`${path}\\Invoices`] })
      : HttpResponse.json({ path: null, parent: null, folders: ['D:\\BoldIdpIntake'] });
  }),
  http.get(/\/api\/v1\/source-activity/, () => HttpResponse.json({
    items: [
      { id: 'a1', sourceId: 'f1', sourceName: 'Scanner inbox', receivedOn: '2026-11-24T09:40:00Z', from: 'INV-001.pdf', subject: 'Watched folder', attachmentCount: 1, result: 'Imported', detail: 'Moved to Processed.', documentIds: ['d1'], occurredOn: '2026-11-24T09:42:00Z' },
      { id: 'a2', sourceId: 'e1', sourceName: 'Supplier mailbox', receivedOn: '2026-11-24T09:00:00Z', from: 'billing@northwind.example', subject: 'Invoice', attachmentCount: 1, result: 'Imported', detail: 'Email row.', documentIds: [], occurredOn: '2026-11-24T09:00:00Z' },
    ], page: 1, pageSize: 100, total: 2,
  })),
  http.get(/\/api\/v1\/folder-sources$/, () => (listFails ? HttpResponse.json({ title: 'Down' }, { status: 500 }) : HttpResponse.json(folders))),
  http.post(/\/api\/v1\/folder-sources\/test$/, async ({ request }) => {
    calls.push({ method: 'POST', path: 'test', body: await request.json() });
    return HttpResponse.json({ succeeded: true, checks: [{ name: 'Allowed folder', passed: true, detail: null }, { name: 'Files waiting', passed: true, detail: '2 matching files will be imported.' }] });
  }),
  http.post(/\/api\/v1\/folder-sources$/, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    calls.push({ method: 'POST', path: 'create', body });
    return HttpResponse.json(folder({ id: 'f3', ...body }), { status: 201 });
  }),
  http.post(/\/api\/v1\/folder-sources\/([^/]+)\/(pause|resume|check-again)$/, ({ request }) => {
    calls.push({ method: 'POST', path: new URL(request.url).pathname.split('/').slice(-2).join('/') });
    return HttpResponse.json(folder());
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  calls.length = 0;
  enabled = true;
  listFails = false;
  folders = [folder(), folder({ id: 'f2', name: 'AP drop', path: 'D:\\BoldIdpIntake\\AP', status: 'NeedsAttention', connectionError: 'Folder not found. It may have been renamed or removed.' })];
});
afterAll(() => server.close());

const open = () => render(
  <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><WatchedFoldersPage /></MemoryRouter>
  </QueryClientProvider></Provider>,
);

describe('Watched folders page (S-009D)', () => {
  it('lists folders with status, imported today and the attention banner', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Watched folders' });
    expect(within(table).getByText('Scanner inbox')).toBeInTheDocument();
    expect(within(table).getByText('Needs attention')).toBeInTheDocument();
    expect(within(table).getByText('Folder not found. It may have been renamed or removed.')).toBeInTheDocument();
    expect(within(table).getAllByText('Move to Processed')).toHaveLength(2);
    expect(screen.getByText('1 watched folder stopped importing.')).toBeInTheDocument();
  });

  it('checks a folder again', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Check again' }));
    expect(await screen.findByText('AP drop will be checked again within a minute.')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'POST', path: 'f2/check-again' });
  });

  it('syncs an active watched folder immediately', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Sync Scanner inbox' }));
    expect(await screen.findByText('Scanner inbox will be checked within a minute.')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'POST', path: 'f1/check-again' });
  });

  it('pauses a folder', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Pause Scanner inbox' }));
    expect(await screen.findByText('Scanner inbox paused. New files stay in the folder.')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'POST', path: 'f1/pause' });
  });

  it('shows only folder rows in the activity table', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Folder activity' });
    expect(within(table).getByText('INV-001.pdf')).toBeInTheDocument();
    expect(within(table).queryByText('Email row.')).toBeNull();
  });

  it('warns when the server has no allowed folders', async () => {
    enabled = false;
    open();
    expect(await screen.findByText(/Watched folders are not configured on this server/)).toBeInTheDocument();
  });

  it('shows an error with Try again when folders fail to load', async () => {
    listFails = true;
    open();
    expect(await screen.findByText('Watched folders unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('blocks saving without a name or folder', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add watched folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add watched folder' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and start' }));
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose the folder to watch.')).toBeInTheDocument();
    expect(calls.filter((c) => c.path === 'create')).toHaveLength(0);
  });

  it('picks a folder with Browse, tests it and saves it', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add watched folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add watched folder' });
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Browse…' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'BoldIdpIntake' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Invoices' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Use this folder' }));
    expect(within(dialog).getByLabelText('Folder on the Bold IDP server *')).toHaveValue('D:\\BoldIdpIntake\\Invoices');
    expect(within(dialog).getByLabelText('Name *')).toHaveValue('Invoices');

    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'PNG' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Test folder' }));
    expect(await within(dialog).findByText('Folder is ready.')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and start' }));
    await screen.findByRole('table', { name: 'Watched folders' });
    const created = calls.find((c) => c.path === 'create');
    expect(created?.body).toMatchObject({ name: 'Invoices', path: 'D:\\BoldIdpIntake\\Invoices', fileTypes: ['PDF', 'JPG'], afterImport: 'Move', processedFolder: 'Processed' });
  });
});
