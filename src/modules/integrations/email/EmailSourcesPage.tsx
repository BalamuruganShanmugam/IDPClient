import { useState } from 'react';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { IntegrationSourcesTabs } from '../IntegrationSourcesTabs';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { EmailSourceDialog } from './EmailSourceDialog';
import { actionLabel, pollLabel, typeLabel } from './emailSourceRules';
import type { EmailSourceDto } from './emailSourcesApi';
import {
  useDeleteEmailSource, useEmailActivity, useEmailIntakeSettings, useEmailSources, usePollEmailSourceNow,
  useReconnectEmailSource, useToggleEmailSource,
} from './useEmailSources';
import { SignInError, signInWithPopup } from './emailSignIn';
import './emailSources.css';

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
const STATUS_PILL = { Active: ['p-ok', 'Active'], Paused: ['p-n', 'Paused'], NeedsAttention: ['p-bad', 'Needs attention'] } as const;
const RESULT_PILL: Record<string, string> = { Imported: 'p-ok', Failed: 'p-bad', Skipped: 'p-n' };

function StatusPill({ status }: { status: string }) {
  const [tone, label] = STATUS_PILL[status as keyof typeof STATUS_PILL] ?? ['p-n', status];
  return <span className={`pill ${tone}`}>{label}</span>;
}

/** Integrations > Email sources (S-009C client). */
export function EmailSourcesPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const sources = useEmailSources();
  const activity = useEmailActivity();
  const toggle = useToggleEmailSource();
  const pollNow = usePollEmailSourceNow();
  const reconnect = useReconnectEmailSource();
  const remove = useDeleteEmailSource();
  const settings = useEmailIntakeSettings();
  const live = settings.data?.connectorMode === 'Live';
  const [dialog, setDialog] = useState<{ open: boolean; source: EmailSourceDto | null }>({ open: false, source: null });
  const [confirmDelete, setConfirmDelete] = useState<EmailSourceDto | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const items = sources.data ?? [];
  const attention = items.filter((s) => s.status === 'NeedsAttention');
  const active = items.filter((s) => s.status === 'Active').length;

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await action();
      setMessage({ tone: 'success', text: success });
    } catch (error) {
      if (error instanceof SignInError && error.cancelled) return;
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The request failed.' });
    }
  }

  /** Live: real popup sign-in, then reconnect with the new connection. Simulated: reconnect with the same account. */
  async function signInAgain(source: EmailSourceDto) {
    if (!live) return reconnect.mutateAsync({ id: source.id, account: source.account });
    const signedIn = await signInWithPopup(source.type);
    return reconnect.mutateAsync({ id: source.id, connectionId: signedIn.connectionId });
  }

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Email sources" />
          <h1>Email sources</h1>
          <p className="sub">PDF, JPG and PNG attachments from Microsoft 365, Gmail and IMAP (Outlook or Gmail) mailboxes are imported and auto-classified.</p>
        </div>
      </div>

      <IntegrationsTabs current="sources" />
      <IntegrationSourcesTabs current="email" />
      {canManage ? <div className="bar"><button type="button" className="button primary" onClick={() => setDialog({ open: true, source: null })}>Add email source</button></div> : null}

      {settings.data && !live ? (
        <p className="schema-editor__banner schema-editor__banner--warning email-sources__banner" role="note">
          Simulated mode: sign-in and mailboxes are simulated on the server. No real Microsoft 365, Gmail or IMAP mailbox is read.
        </p>
      ) : null}

      {attention.length > 0 ? (
        <div className="schema-editor__banner schema-editor__banner--error email-sources__banner" role="status">
          <b>{attention.length} email source{attention.length > 1 ? 's' : ''} stopped importing.</b> Sign in again to resume. Mail stays in the mailbox until then.
        </div>
      ) : null}

      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone} email-sources__banner`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {sources.isError ? (
        <ErrorState title="Email sources unavailable" description={sources.error instanceof Error ? sources.error.message : 'Failed to load email sources.'} onRetry={() => { void sources.refetch(); }} />
      ) : sources.isPending ? (
        <LoadingState title="Loading email sources" />
      ) : items.length === 0 ? (
        <EmptyState title="No email sources yet" description="Add one to import attachments automatically." />
      ) : (
        <>
          <p className="muted email-sources__summary">{active} of {items.length} active</p>
          <div className="tw">
            <table aria-label="Email sources">
              <thead>
                <tr><th>Source</th><th>Connection</th><th>Watching</th><th>After import</th><th>Status</th><th>Last checked</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.name}</b><br /><small className="muted">{s.mailboxAddress || s.account}</small></td>
                    <td>{typeLabel(s.type)}<br /><small className="muted">Signed in as {s.account}</small></td>
                    <td>{s.folder}<br /><small className="muted">Every {pollLabel(s.pollIntervalMinutes)}</small></td>
                    <td>{actionLabel(s.afterImport, s.type)}<br /><small className="muted">Failures: {s.failedFolder}</small></td>
                    <td><StatusPill status={s.status} />{s.status === 'NeedsAttention' && s.connectionError ? <><br /><small className="muted">{s.connectionError}</small></> : null}</td>
                    <td>{when(s.lastCheckedOn)}</td>
                    <td className="email-sources__actions">
                      {s.status === 'NeedsAttention' ? (
                        <button type="button" className="button primary" disabled={reconnect.isPending}
                          onClick={() => { void run(() => signInAgain(s), `${s.name} is signed in again.`); }}>Sign in again</button>
                      ) : null}
                      {canManage ? <button type="button" className="secondary-button" aria-label={`Edit ${s.name}`} onClick={() => setDialog({ open: true, source: s })}>Edit</button> : null}
                      <button type="button" className="secondary-button" aria-label={`${s.enabled ? 'Pause' : 'Resume'} ${s.name}`} disabled={toggle.isPending}
                        onClick={() => { void run(() => toggle.mutateAsync({ id: s.id, enabled: !s.enabled }), s.enabled ? `${s.name} paused. New email stays in the mailbox.` : `${s.name} resumed.`); }}>
                        {s.enabled ? 'Pause' : 'Resume'}
                      </button>
                      {canManage ? <button type="button" className="secondary-button" aria-label={`Delete ${s.name}`} onClick={() => setConfirmDelete(s)}>Delete</button> : null}
                      {s.enabled && s.status !== 'NeedsAttention' ? (
                        <button type="button" className="secondary-button" aria-label={`Sync ${s.name}`} disabled={pollNow.isPending}
                          onClick={() => { void run(() => pollNow.mutateAsync(s.id), `${s.name} will be checked within a minute.`); }}>Sync</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted email-sources__note">An email is moved or marked only after all its attachments are imported. Failed emails are retried, then moved to the failure folder.</p>
        </>
      )}

      <h2 className="email-sources__heading">Email activity</h2>
      {activity.isError ? (
        <p className="muted">Activity is unavailable right now.</p>
      ) : !activity.data ? (
        <p className="muted">Loading activity…</p>
      ) : activity.data.items.length === 0 ? (
        <p className="muted">No email has been checked yet.</p>
      ) : (
        <div className="tw">
          <table aria-label="Email activity">
            <thead><tr><th>Received</th><th>Source</th><th>From</th><th>Subject</th><th>Files</th><th>Result</th><th>Details</th></tr></thead>
            <tbody>
              {activity.data.items.map((a) => (
                <tr key={a.id}>
                  <td>{when(a.receivedOn)}</td>
                  <td>{a.sourceName}</td>
                  <td>{a.from}</td>
                  <td>{a.subject}</td>
                  <td>{a.attachmentCount}</td>
                  <td><span className={`pill ${RESULT_PILL[a.result] ?? 'p-n'}`}>{a.result}</span></td>
                  <td className="email-sources__detail">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EmailSourceDialog open={dialog.open} source={dialog.source} onClose={() => setDialog({ open: false, source: null })} />

      {confirmDelete ? (
        <div className="review-dialog__overlay" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmDelete(null); }}>
          <div className="review-dialog" role="alertdialog" aria-modal="true" aria-labelledby="es-delete-title">
            <header className="review-dialog__header"><h2 id="es-delete-title" className="review-dialog__title">Delete {confirmDelete.name}?</h2></header>
            <div className="review-dialog__body">
              <p>Bold IDP stops importing from this source and removes its saved sign-in. Documents already imported are kept. Email in the mailbox is not changed.</p>
            </div>
            <div className="review-dialog__actions">
              <button type="button" className="secondary-button" autoFocus onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button type="button" className="button primary" disabled={remove.isPending}
                onClick={() => { const target = confirmDelete; setConfirmDelete(null); void run(() => remove.mutateAsync(target.id), `${target.name} deleted.`); }}>Delete</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
