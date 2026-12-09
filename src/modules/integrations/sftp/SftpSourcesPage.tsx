import { useState } from 'react';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { IntegrationSourcesTabs } from '../IntegrationSourcesTabs';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { SftpSourceDialog } from './SftpSourceDialog';
import { sftpAfterImportLabel, sftpPollLabel } from './sftpSourceRules';
import type { SftpSourceDto } from './sftpSourcesApi';
import { useDeleteSftpSource, usePollSftpNow, useSftpActivity, useSftpSettings, useSftpSources, useToggleSftpSource } from './useSftpSources';
import '../email/emailSources.css';
import './sftpSources.css';

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
const STATUS_PILL = {
  Draft: ['p-n', 'Draft'],
  Running: ['p-ok', 'Running'],
  Warning: ['p-warn', 'Warning'],
  Error: ['p-bad', 'Error'],
  Paused: ['p-n', 'Paused'],
} as const;
const RESULT_PILL: Record<string, string> = { Imported: 'p-ok', Failed: 'p-bad', Skipped: 'p-n' };

function StatusPill({ status }: { status: string }) {
  const [tone, label] = STATUS_PILL[status as keyof typeof STATUS_PILL] ?? ['p-n', status];
  return <span className={`pill ${tone}`}>{label}</span>;
}

/** Integrations > SFTP sources (S-009F client). Sits next to Watched folders. */
export function SftpSourcesPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const sources = useSftpSources();
  const settings = useSftpSettings();
  const activity = useSftpActivity(sources.data?.map((s) => s.id));
  const toggle = useToggleSftpSource();
  const pollNow = usePollSftpNow();
  const remove = useDeleteSftpSource();
  const [dialog, setDialog] = useState<{ open: boolean; source: SftpSourceDto | null }>({ open: false, source: null });
  const [confirmDelete, setConfirmDelete] = useState<SftpSourceDto | null>(null);
  const [typedName, setTypedName] = useState('');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const items = sources.data ?? [];
  const attention = items.filter((s) => s.status === 'Warning' || s.status === 'Error');
  const running = items.filter((s) => s.status === 'Running' || s.status === 'Warning').length;

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await action();
      setMessage({ tone: 'success', text: success });
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The request failed.' });
    }
  }

  const polling = (s: SftpSourceDto) => s.status === 'Running' || s.status === 'Warning';

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="SFTP sources" />
          <h1>SFTP sources</h1>
          <p className="sub">PDF, JPG and PNG files on your SFTP servers are fetched on a schedule and sent straight to processing.</p>
        </div>
      </div>

      <IntegrationsTabs current="sources" />
      <IntegrationSourcesTabs current="sftp" />
      {canManage ? <div className="bar"><button type="button" className="button primary" onClick={() => setDialog({ open: true, source: null })}>Add SFTP source</button></div> : null}

      {settings.data && !settings.data.enabled ? (
        <p className="schema-editor__banner schema-editor__banner--warning email-sources__banner" role="note">
          SFTP sources are turned off on this server. An administrator must set <code>SftpIntake:Enabled</code> to <code>true</code>.
        </p>
      ) : null}

      {attention.length > 0 ? (
        <div className="schema-editor__banner schema-editor__banner--error email-sources__banner" role="status">
          <b>{attention.length} SFTP source{attention.length > 1 ? 's need' : ' needs'} attention.</b> Fix the problem shown, test the connection, then resume or poll now. Files stay on the server until then.
        </div>
      ) : null}

      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone} email-sources__banner`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {sources.isError ? (
        <ErrorState title="SFTP sources unavailable" description={sources.error instanceof Error ? sources.error.message : 'Failed to load SFTP sources.'} onRetry={() => { void sources.refetch(); }} />
      ) : sources.isPending ? (
        <LoadingState title="Loading SFTP sources" />
      ) : items.length === 0 ? (
        <EmptyState title="No SFTP sources yet" description="Add one to import documents that partners upload to an SFTP server." />
      ) : (
        <>
          <p className="muted email-sources__summary">{running} of {items.length} running</p>
          <div className="tw">
            <table aria-label="SFTP sources">
              <thead>
                <tr><th>Source</th><th>Schedule</th><th>After import</th><th>Status</th><th>Imported today</th><th>Last checked</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.name}</b><br />
                      <small className="sftp-sources__target">{s.username}@{s.host}:{s.port}{s.sourceFolder}{s.includeSubfolders ? ' (and subfolders)' : ''}</small>
                      {!s.hostKeyFingerprint ? <><br /><small className="muted">Host key not verified</small></> : null}
                    </td>
                    <td>Every {sftpPollLabel(s.pollIntervalMinutes)}</td>
                    <td>{sftpAfterImportLabel(s)}<br /><small className="muted">Failures: {s.failedFolder || 'left in place'}</small></td>
                    <td><StatusPill status={s.status} />{(s.status === 'Warning' || s.status === 'Error') && s.lastError ? <><br /><small className="muted">{s.lastError}</small></> : null}</td>
                    <td>{s.importedToday}</td>
                    <td>{when(s.lastCheckedOn)}</td>
                    <td className="email-sources__actions">
                      {canManage ? <button type="button" className="secondary-button" aria-label={`Edit ${s.name}`} onClick={() => setDialog({ open: true, source: s })}>Edit</button> : null}
                      {s.status !== 'Draft' ? (
                        <button type="button" className="secondary-button" aria-label={`${polling(s) ? 'Pause' : 'Resume'} ${s.name}`} disabled={toggle.isPending}
                          onClick={() => { void run(() => toggle.mutateAsync({ id: s.id, enabled: !polling(s) }), polling(s) ? `${s.name} paused. New files stay on the server.` : `${s.name} resumed.`); }}>
                          {polling(s) ? 'Pause' : 'Resume'}
                        </button>
                      ) : (
                        <button type="button" className="button primary" aria-label={`Start ${s.name}`} disabled={toggle.isPending}
                          onClick={() => { void run(() => toggle.mutateAsync({ id: s.id, enabled: true }), `${s.name} started.`); }}>Start</button>
                      )}
                      {canManage ? <button type="button" className="secondary-button" aria-label={`Delete ${s.name}`} onClick={() => { setTypedName(''); setConfirmDelete(s); }}>Delete</button> : null}
                      {polling(s) ? (
                        <button type="button" className="secondary-button" aria-label={`Sync ${s.name}`} disabled={pollNow.isPending}
                          onClick={() => { void run(() => pollNow.mutateAsync(s.id), `${s.name} will be checked within a minute.`); }}>Sync</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted email-sources__note">A file is moved or deleted only after Bold IDP accepts it. A file is never imported twice unless it is replaced on the server.</p>
        </>
      )}

      <h2 className="email-sources__heading">SFTP activity</h2>
      {activity.isError ? (
        <p className="muted">Activity is unavailable right now.</p>
      ) : !activity.data ? (
        <p className="muted">{items.length === 0 && !sources.isPending ? 'No files have been checked yet.' : 'Loading activity…'}</p>
      ) : activity.data.items.length === 0 ? (
        <p className="muted">No files have been checked yet.</p>
      ) : (
        <div className="tw">
          <table aria-label="SFTP activity">
            <thead><tr><th>When</th><th>Source</th><th>File</th><th>Result</th><th>Details</th></tr></thead>
            <tbody>
              {activity.data.items.map((a) => (
                <tr key={a.id}>
                  <td>{when(a.occurredOn)}</td>
                  <td>{a.sourceName}</td>
                  <td>{a.from}</td>
                  <td><span className={`pill ${RESULT_PILL[a.result] ?? 'p-n'}`}>{a.result}</span></td>
                  <td className="email-sources__detail">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SftpSourceDialog open={dialog.open} source={dialog.source} onClose={() => setDialog({ open: false, source: null })} />

      {confirmDelete ? (
        <div className="review-dialog__overlay" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmDelete(null); }}>
          <div className="review-dialog" role="alertdialog" aria-modal="true" aria-labelledby="sftp-delete-title">
            <header className="review-dialog__header"><h2 id="sftp-delete-title" className="review-dialog__title">Delete {confirmDelete.name}?</h2></header>
            <div className="review-dialog__body email-source-form">
              <p>Bold IDP stops polling this server and deletes the saved credentials. Files on the SFTP server are not changed, and documents already imported are kept.</p>
              <label htmlFor="sftp-delete-confirm">Type <b>{confirmDelete.name}</b> to confirm</label>
              <input id="sftp-delete-confirm" className="email-source-form__input" value={typedName} autoFocus onChange={(e) => setTypedName(e.target.value)} />
            </div>
            <div className="review-dialog__actions">
              <button type="button" className="secondary-button" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button type="button" className="button primary" disabled={remove.isPending || typedName.trim() !== confirmDelete.name}
                onClick={() => { const target = confirmDelete; setConfirmDelete(null); void run(() => remove.mutateAsync(target.id), `${target.name} deleted.`); }}>Delete</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
