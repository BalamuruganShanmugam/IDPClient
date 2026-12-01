import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EmailInboxPage } from '../email/EmailInboxPage';
import * as api from '../email/emailIntakeApi';
import type { EmailSourceRecord } from '../email/emailSourceTypes';

vi.mock('../email/emailIntakeApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../email/emailIntakeApi')>();
  return {
    EmailApiError: actual.EmailApiError,
    findEmailSource: vi.fn(),
    getEmailSource: vi.fn(),
    listEmailFolders: vi.fn(),
    testEmailConnection: vi.fn(),
    createEmailSource: vi.fn(),
    updateEmailSource: vi.fn(),
    activateEmailSource: vi.fn(),
    pauseEmailSource: vi.fn(),
    runEmailSourceNow: vi.fn(),
    getEmailRuns: vi.fn(),
  };
});

const mocked = vi.mocked(api);

const savedSource: EmailSourceRecord = {
  id: 'src-1',
  name: 'AP inbox',
  sourceType: 'Email',
  status: 'Draft',
  configurationJson: '{}',
  lastTestResult: 'NotTested',
  lastSyncAtUtc: null,
  totalDocumentsIngested: 0,
  isEnabled: false,
  version: 1,
};

function renderPage() {
  return render(<MemoryRouter><EmailInboxPage /></MemoryRouter>);
}

function fillConnect() {
  fireEvent.change(screen.getByLabelText('Source name'), { target: { value: 'AP inbox' } });
  fireEvent.change(screen.getByLabelText(/Mailbox address/), { target: { value: 'invoices@contoso.com' } });
  fireEvent.change(screen.getByLabelText(/Directory \(tenant\) ID/), { target: { value: '7f0c3f3e-3d1b-4a7e-9a52-2d7d3f0f6b11' } });
  fireEvent.change(screen.getByLabelText(/Application \(client\) ID/), { target: { value: '0b9d2a44-1c55-4c43-8a9b-6f1d1f6a2c22' } });
  fireEvent.change(screen.getByLabelText(/Client secret variable/), { target: { value: 'EMAIL_M365_SECRET' } });
}

describe('EmailInboxPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.findEmailSource.mockResolvedValue(null);
    mocked.getEmailRuns.mockResolvedValue([]);
    mocked.listEmailFolders.mockResolvedValue([
      { id: 'inbox-id', displayName: 'Inbox', path: 'Inbox', unreadCount: 12, totalCount: 40 },
      { id: 'imported-id', displayName: 'Imported', path: 'Inbox / Imported', unreadCount: 0, totalCount: 0 },
    ]);
  });

  it('starts on the Connect step with Microsoft 365 selected and other providers disabled', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Connect a mailbox' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Microsoft 365/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Other \(IMAP\)/ })).toBeDisabled();
  });

  it('blocks Next until the sign-in details are valid', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Connect a mailbox' });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Directory (tenant) ID must be a GUID.');
    expect(mocked.listEmailFolders).not.toHaveBeenCalled();
  });

  it('loads mailbox folders when leaving the Connect step', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Connect a mailbox' });
    fillConnect();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('heading', { name: 'Folder and schedule' })).toBeInTheDocument();
    expect(mocked.listEmailFolders).toHaveBeenCalledWith(expect.objectContaining({ mailbox: 'invoices@contoso.com', secretVariableName: 'EMAIL_M365_SECRET' }));
    expect(screen.getByRole('option', { name: 'Inbox / Imported' })).toBeInTheDocument();
  });

  it('shows the connection test checks on the last step', async () => {
    mocked.testEmailConnection.mockResolvedValue({
      success: true,
      result: 'Success',
      message: 'Connection works.',
      checks: [{ name: 'Mailbox and folder', passed: true, detail: 'invoices@contoso.com · Inbox' }],
      matchingMessages: 0,
    });
    renderPage();
    await screen.findByRole('heading', { name: 'Connect a mailbox' });
    fillConnect();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('heading', { name: 'Folder and schedule' });
    fireEvent.click(screen.getByRole('button', { name: /After import/ }));
    fireEvent.change(await screen.findByLabelText(/Move imported emails to/), { target: { value: 'imported-id' } });

    fireEvent.click(screen.getByRole('button', { name: /Review and test/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Test connection' }));

    expect(await screen.findByText('Connection works.')).toBeInTheDocument();
    expect(screen.getByText(/invoices@contoso.com · Inbox/)).toBeInTheDocument();
  });

  it('stops on After import when jumping ahead without a destination folder', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Connect a mailbox' });
    fillConnect();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('heading', { name: 'Folder and schedule' });

    fireEvent.click(screen.getByRole('button', { name: /Review and test/ }));

    expect(await screen.findByRole('heading', { name: 'After import' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the folder that imported emails are moved to.');
  });

  it('switches to Google Workspace with its own fields and the admin guide', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Connect a mailbox' });

    fireEvent.click(screen.getByRole('button', { name: /Google Workspace/ }));

    expect(screen.getByRole('button', { name: /Google Workspace/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText(/Directory \(tenant\) ID/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Service account key variable/)).toBeInTheDocument();
    expect(screen.getByText(/Admin setup guide/)).toBeInTheDocument();
    expect(screen.getByText('https://www.googleapis.com/auth/gmail.modify')).toBeInTheDocument();
    expect(screen.getByText(/gmail.googleapis.com/)).toBeInTheDocument();
  });

  it('sets up a Gmail inbox with a label that will be created', async () => {
    mocked.listEmailFolders.mockResolvedValue([
      { id: 'INBOX', displayName: 'INBOX', path: 'INBOX', unreadCount: 0, totalCount: 0 },
      { id: 'Label_1', displayName: 'Invoices', path: 'Invoices', unreadCount: 0, totalCount: 0 },
    ]);
    mocked.createEmailSource.mockResolvedValue(savedSource);
    mocked.activateEmailSource.mockResolvedValue({ id: 'src-1', status: 'Active', isEnabled: true, version: 2 });
    renderPage();
    await screen.findByRole('heading', { name: 'Connect a mailbox' });
    fireEvent.click(screen.getByRole('button', { name: /Google Workspace/ }));
    fireEvent.change(screen.getByLabelText('Source name'), { target: { value: 'AP Gmail' } });
    fireEvent.change(screen.getByLabelText(/Mailbox address/), { target: { value: 'invoices@contoso.com' } });
    fireEvent.change(screen.getByLabelText(/Service account key variable/), { target: { value: 'GMAIL_SA_JSON' } });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Label to read')).toBeInTheDocument();
    expect(mocked.listEmailFolders).toHaveBeenCalledWith(expect.objectContaining({ provider: 'GoogleWorkspace', mailbox: 'invoices@contoso.com' }));

    fireEvent.click(screen.getByRole('button', { name: /After import/ }));
    const imported = await screen.findByLabelText(/Label imported emails/);
    expect(imported).toHaveValue('new:Bold IDP/Imported');
    expect(screen.getByRole('option', { name: 'Bold IDP/Imported (will be created)' })).toBeInTheDocument();
    expect(screen.getByText('Move to Trash')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Review and test/ }));
    expect(await screen.findByText(/Remove UNREAD and INBOX, add Bold IDP\/Imported/)).toBeInTheDocument();
    mocked.findEmailSource.mockResolvedValue({ ...savedSource, status: 'Active', isEnabled: true });
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));

    await waitFor(() => expect(mocked.activateEmailSource).toHaveBeenCalledWith('src-1'));
    expect(mocked.createEmailSource.mock.calls[0][0]).toMatchObject({
      provider: 'GoogleWorkspace',
      secretVariableName: 'GMAIL_SA_JSON',
      directoryTenantId: '',
      importedFolderId: 'new:Bold IDP/Imported',
      importedFolderName: 'Bold IDP/Imported',
    });
  });

  it('saves the source and turns it on, then shows Activity', async () => {
    mocked.createEmailSource.mockResolvedValue(savedSource);
    mocked.activateEmailSource.mockResolvedValue({ id: 'src-1', status: 'Active', isEnabled: true, version: 2 });
    renderPage();
    await screen.findByRole('heading', { name: 'Connect a mailbox' });
    fillConnect();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('heading', { name: 'Folder and schedule' });
    fireEvent.click(screen.getByRole('button', { name: /After import/ }));
    fireEvent.change(await screen.findByLabelText(/Move imported emails to/), { target: { value: 'imported-id' } });
    fireEvent.click(screen.getByRole('button', { name: /Review and test/ }));

    mocked.findEmailSource.mockResolvedValue({ ...savedSource, status: 'Active', isEnabled: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }));

    await waitFor(() => expect(mocked.activateEmailSource).toHaveBeenCalledWith('src-1'));
    const [config, name] = mocked.createEmailSource.mock.calls[0];
    expect(name).toBe('AP inbox');
    expect(config).toMatchObject({ importedFolderId: 'imported-id', importedFolderName: 'Inbox / Imported' });
    expect(await screen.findByRole('heading', { name: 'Recent emails' })).toBeInTheDocument();
  });

  it('opens an existing active source on the Activity tab with its emails', async () => {
    mocked.findEmailSource.mockResolvedValue({ ...savedSource, status: 'Active', isEnabled: true, totalDocumentsIngested: 3 });
    mocked.getEmailRuns.mockResolvedValue([
      {
        id: 'run-1', sourceId: 'src-1', trigger: 'Scheduled', status: 'Completed',
        startedAtUtc: new Date().toISOString(), completedAtUtc: new Date().toISOString(),
        emailsRead: 2, documentsCreated: 1, emailsSkipped: 1, emailsFailed: 0, errorMessage: null,
        items: [
          { messageId: 'm1', receivedAtUtc: new Date().toISOString(), from: 'billing@abc-corp.com', subject: 'Invoice 1234', attachments: ['invoice_1234.pdf'], documentIds: ['d1'], outcome: 'Imported', detail: '1 document(s) created' },
          { messageId: 'm2', receivedAtUtc: new Date().toISOString(), from: 'news@digest.com', subject: 'Weekly digest', attachments: [], documentIds: [], outcome: 'Skipped', detail: 'Skipped: sender blocked' },
        ],
      },
    ]);

    renderPage();

    expect(await screen.findByText('Invoice 1234')).toBeInTheDocument();
    expect(screen.getByText('1 document')).toBeInTheDocument();
    expect(screen.getByText('Skipped: sender blocked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();

    mocked.runEmailSourceNow.mockResolvedValue({ message: 'ok' });
    mocked.getEmailSource.mockResolvedValue({ ...savedSource, status: 'Active', isEnabled: true });
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }));
    await waitFor(() => expect(mocked.runEmailSourceNow).toHaveBeenCalledWith('src-1'));
  });
});
