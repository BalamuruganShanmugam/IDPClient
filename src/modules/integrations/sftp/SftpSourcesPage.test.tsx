import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SftpSourcesPage } from './SftpSourcesPage';

const FP = 'SHA256:AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg';

const source = (over: Record<string, unknown> = {}) => ({
  id: 's1', name: 'Vendor invoices', description: null, host: 'sftp.company.com', port: 22, username: 'vendor_user', authMethod: 'Password',
  hasPassword: true, hasPrivateKey: false, hasPrivateKeyPassphrase: false, privateKeyInfo: null, hostKeyFingerprint: FP,
  sourceFolder: '/incoming', includeSubfolders: false, afterImport: 'Move', processedFolder: '/processed', failedFolder: '/failed', pollIntervalMinutes: 5,
  enabled: true, status: 'Running', lastError: null, consecutiveFailures: 0, lastCheckedOn: '2026-11-29T09:42:00Z', nextPollOn: null, importedToday: 7,
  createdOn: '2026-11-20T10:00:00Z', updatedOn: '2026-11-20T10:00:00Z', ...over,
});

const initial = () => [
  source(),
  source({ id: 's2', name: 'Claims feed', host: 'files.insurer.example', status: 'Error', enabled: false, lastError: 'Server identity verification failed.', hostKeyFingerprint: null }),
];
let sources = initial();
let listFails = false;
const passingTest = (): Record<string, unknown> => ({ succeeded: true, hostKey: { keyType: 'ssh-ed25519', fingerprint: FP }, hostKeyChanged: false, checks: [
  { name: 'Host reachable', status: 'Passed', detail: null },
  { name: 'Host key', status: 'Warning', detail: 'Not verified. Trust the key shown to verify it on every connection.' },
  { name: 'Authentication', status: 'Passed', detail: null },
] });
let testResult = passingTest();
const calls: Array<{ method: string; path: string; body?: unknown }> = [];

const server = setupServer(
  http.get(/\/api\/v1\/sftp-sources\/settings$/, () => HttpResponse.json({ enabled: true, maxFileSizeMb: 50, fileTypes: ['PDF', 'JPG', 'PNG'] })),
  http.get(/\/api\/v1\/source-activity/, () => HttpResponse.json({
    items: [
      { id: 'a1', sourceId: 's1', sourceName: 'Vendor invoices', receivedOn: '2026-11-29T09:40:00Z', from: '/incoming/INV-001.pdf', subject: 'SFTP', attachmentCount: 1, result: 'Imported', detail: 'Moved to /processed.', documentIds: ['d1'], occurredOn: '2026-11-29T09:42:00Z' },
      { id: 'a2', sourceId: 'f1', sourceName: 'Scanner inbox', receivedOn: '2026-11-29T09:00:00Z', from: 'scan.pdf', subject: 'Watched folder', attachmentCount: 1, result: 'Imported', detail: 'Folder row.', documentIds: [], occurredOn: '2026-11-29T09:00:00Z' },
    ], page: 1, pageSize: 100, total: 2,
  })),
  http.get(/\/api\/v1\/sftp-sources$/, () => (listFails ? HttpResponse.json({ title: 'Down' }, { status: 500 }) : HttpResponse.json(sources))),
  http.post(/\/api\/v1\/sftp-sources\/test$/, async ({ request }) => {
    calls.push({ method: 'POST', path: 'test', body: await request.json() });
    return HttpResponse.json(testResult);
  }),
  http.post(/\/api\/v1\/sftp-sources$/, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    calls.push({ method: 'POST', path: 'create', body });
    return HttpResponse.json(source({ id: 's3', ...body }), { status: 201 });
  }),
  http.put(/\/api\/v1\/sftp-sources\/([^/]+)$/, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    calls.push({ method: 'PUT', path: new URL(request.url).pathname.split('/').pop() ?? '', body });
    return HttpResponse.json(source(body));
  }),
  http.delete(/\/api\/v1\/sftp-sources\/([^/]+)$/, ({ request }) => {
    calls.push({ method: 'DELETE', path: new URL(request.url).pathname.split('/').pop() ?? '' });
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(/\/api\/v1\/sftp-sources\/([^/]+)\/(pause|resume|poll-now)$/, ({ request }) => {
    calls.push({ method: 'POST', path: new URL(request.url).pathname.split('/').slice(-2).join('/') });
    return HttpResponse.json(source());
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  calls.length = 0;
  listFails = false;
  sources = initial();
  testResult = passingTest();
});
afterAll(() => server.close());

const open = () => render(
  <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><SftpSourcesPage /></MemoryRouter>
  </QueryClientProvider></Provider>,
);

async function openAddDialog() {
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Add SFTP source' }));
  return screen.findByRole('dialog', { name: 'Add SFTP source' });
}

async function fillConnection(dialog: HTMLElement) {
  await userEvent.type(within(dialog).getByLabelText('Connection name *'), 'Supplier feed');
  await userEvent.type(within(dialog).getByLabelText('Host *'), 'sftp.supplier.example');
  await userEvent.type(within(dialog).getByLabelText('Username *'), 'feed');
  await userEvent.type(within(dialog).getByLabelText('Password *'), 'pw-123');
}

describe('SFTP sources page (S-009F)', () => {
  it('lists sources with status pills, target and the attention banner (AC-SFTP-UI-02)', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'SFTP sources' });
    expect(within(table).getByText('Vendor invoices')).toBeInTheDocument();
    expect(within(table).getByText('vendor_user@sftp.company.com:22/incoming')).toBeInTheDocument();
    expect(within(table).getByText('Running')).toBeInTheDocument();
    expect(within(table).getByText('Error')).toBeInTheDocument();
    expect(within(table).getByText('Server identity verification failed.')).toBeInTheDocument();
    expect(within(table).getByText('Host key not verified')).toBeInTheDocument();
    expect(screen.getByText('1 SFTP source needs attention.')).toBeInTheDocument();
  });

  it('polls now, pauses and resumes', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Sync Vendor invoices' }));
    expect(await screen.findByText('Vendor invoices will be checked within a minute.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pause Vendor invoices' }));
    await userEvent.click(screen.getByRole('button', { name: 'Resume Claims feed' }));
    expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining(['s1/poll-now', 's1/pause', 's2/resume']));
  });

  it('shows only SFTP rows in the activity table (AC-SFTP-UI-09)', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'SFTP activity' });
    expect(within(table).getByText('/incoming/INV-001.pdf')).toBeInTheDocument();
    expect(within(table).queryByText('Folder row.')).toBeNull();
  });

  it('shows an error with Try again when sources fail to load', async () => {
    listFails = true;
    open();
    expect(await screen.findByText('SFTP sources unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('deletes only after the name is typed', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Vendor invoices' }));
    const confirm = await screen.findByRole('alertdialog');
    const del = within(confirm).getByRole('button', { name: 'Delete' });
    expect(del).toBeDisabled();
    await userEvent.type(within(confirm).getByLabelText(/to confirm/), 'Vendor invoices');
    await userEvent.click(del);
    expect(await screen.findByText('Vendor invoices deleted.')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'DELETE', path: 's1' });
  });

  it('switches credential fields with the authentication method (AC-SFTP-UI-03)', async () => {
    const dialog = await openAddDialog();
    expect(within(dialog).getByLabelText('Password *')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Private key file *')).toBeNull();
    await userEvent.selectOptions(within(dialog).getByLabelText('Authentication method *'), 'PrivateKey');
    expect(within(dialog).queryByLabelText('Password *')).toBeNull();
    expect(within(dialog).getByLabelText('Private key file *')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Key passphrase')).toBeInTheDocument();
    await userEvent.selectOptions(within(dialog).getByLabelText('Authentication method *'), 'PasswordAndKey');
    expect(within(dialog).getByLabelText('Password *')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Private key file *')).toBeInTheDocument();
  });

  it('reads the private key file as text and sends it', async () => {
    const dialog = await openAddDialog();
    await userEvent.selectOptions(within(dialog).getByLabelText('Authentication method *'), 'PrivateKey');
    const file = new File(['-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----\n'], 'id_ed25519');
    fireEvent.change(within(dialog).getByLabelText('Private key file *'), { target: { files: [file] } });
    expect(await within(dialog).findByText('Selected: id_ed25519')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Connection name *'), 'Key feed');
    await userEvent.type(within(dialog).getByLabelText('Host *'), 'sftp.supplier.example');
    await userEvent.type(within(dialog).getByLabelText('Username *'), 'feed');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Test connection' }));
    await within(dialog).findByText('Connection test passed.');
    expect((calls.find((c) => c.path === 'test')?.body as Record<string, unknown>).privateKey).toContain('BEGIN OPENSSH PRIVATE KEY');
  });

  it('shows the processed folder only for Move (AC-SFTP-UI-04)', async () => {
    const dialog = await openAddDialog();
    expect(within(dialog).getByLabelText('Processed folder *')).toHaveValue('/processed');
    await userEvent.selectOptions(within(dialog).getByLabelText('Action *'), 'Leave');
    expect(within(dialog).queryByLabelText('Processed folder *')).toBeNull();
    await userEvent.selectOptions(within(dialog).getByLabelText('Action *'), 'Delete');
    expect(within(dialog).getByText(/deleted from the SFTP server/)).toBeInTheDocument();
  });

  it('blocks invalid input and sends nothing (AC-SFTP-UI-05)', async () => {
    const dialog = await openAddDialog();
    await userEvent.type(within(dialog).getByLabelText('Host *'), 'sftp://x.example');
    await userEvent.clear(within(dialog).getByLabelText('Port *'));
    await userEvent.type(within(dialog).getByLabelText('Port *'), '70000');
    await userEvent.clear(within(dialog).getByLabelText('Processed folder *'));
    await userEvent.type(within(dialog).getByLabelText('Processed folder *'), '/incoming');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Enter the host name only, without sftp://.')).toBeInTheDocument();
    expect(within(dialog).getByText('Enter a port number between 1 and 65535.')).toBeInTheDocument();
    expect(within(dialog).getByText('Use a folder different from the source folder.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('tests, trusts the host key and saves and starts (AC-SFTP-UI-06, AC-SFTP-UI-07)', async () => {
    const dialog = await openAddDialog();
    await fillConnection(dialog);
    const start = within(dialog).getByRole('button', { name: 'Save & start' });
    expect(start).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Test connection' }));
    expect(await within(dialog).findByText('Connection test passed.')).toBeInTheDocument();
    expect(within(dialog).getByText(/Host key: Not verified/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Trust this host key' }));
    expect(within(dialog).getByLabelText('SSH host key fingerprint')).toHaveValue(FP);
    expect(start).toBeEnabled();
    await userEvent.click(start);
    await screen.findByRole('table', { name: 'SFTP sources' });
    expect(calls.find((c) => c.path === 'create')?.body).toMatchObject({
      name: 'Supplier feed', host: 'sftp.supplier.example', port: 22, username: 'feed', authMethod: 'Password', password: 'pw-123', hostKeyFingerprint: FP,
      sourceFolder: '/incoming', afterImport: 'Move', processedFolder: '/processed', failedFolder: '/failed', pollIntervalMinutes: 5, enabled: true,
    });
  });

  it('lets a source be saved without a host key and without starting', async () => {
    const dialog = await openAddDialog();
    await fillConnection(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByRole('table', { name: 'SFTP sources' });
    expect(calls.find((c) => c.path === 'create')?.body).toMatchObject({ hostKeyFingerprint: null, enabled: false });
  });

  it('needs a new passing test after the host changes', async () => {
    const dialog = await openAddDialog();
    await fillConnection(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Test connection' }));
    await within(dialog).findByText('Connection test passed.');
    await userEvent.type(within(dialog).getByLabelText('Host *'), 'x');
    expect(within(dialog).getByRole('button', { name: 'Save & start' })).toBeDisabled();
  });

  it('never shows saved secrets on edit and keeps them when untouched (AC-SFTP-UI-08)', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Vendor invoices' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit SFTP source' });
    expect(within(dialog).getByText('Saved')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Password *')).not.toBeInstanceOf(HTMLInputElement);
    await userEvent.clear(within(dialog).getByLabelText('Connection name *'));
    await userEvent.type(within(dialog).getByLabelText('Connection name *'), 'Vendor invoices APAC');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await screen.findByRole('table', { name: 'SFTP sources' });
    const put = calls.find((c) => c.method === 'PUT');
    expect(put?.path).toBe('s1');
    expect(put?.body).toMatchObject({ name: 'Vendor invoices APAC', password: null });
  });

  it('offers to replace a changed host key', async () => {
    testResult = { succeeded: false, hostKey: { keyType: 'ssh-ed25519', fingerprint: 'SHA256:ZZZZEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg' }, hostKeyChanged: true,
      checks: [{ name: 'Host key', status: 'Failed', detail: 'Server identity verification failed.' }] };
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Vendor invoices' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit SFTP source' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Test connection' }));
    expect(await within(dialog).findByText('The server presented a different host key.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Replace trusted host key' }));
    expect(within(dialog).getByLabelText('SSH host key fingerprint')).toHaveValue('SHA256:ZZZZEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg');
  });

  it('shows server field errors on the matching field (AC-SFTP-UI-10)', async () => {
    server.use(http.post(/\/api\/v1\/sftp-sources$/, () => HttpResponse.json(
      { title: 'Validation failed', status: 400, errors: [{ field: 'host', message: 'This host is not allowed.' }] }, { status: 400 })));
    const dialog = await openAddDialog();
    await fillConnection(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('This host is not allowed.')).toBeInTheDocument();
  });
});
