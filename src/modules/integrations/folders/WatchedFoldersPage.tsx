import { useState } from 'react';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { IntegrationSourcesTabs } from '../IntegrationSourcesTabs';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { WatchedFolderDialog } from './WatchedFolderDialog';
import { afterImportLabel, pollLabel } from './watchedFolderRules';
import type { FolderSourceDto } from './watchedFoldersApi';
import {
  useCheckFolderAgain, useDeleteFolderSource, useFolderActivity, useFolderIntakeSettings, useFolderSources, useToggleFolderSource,
} from './useWatchedFolders';
import '../email/emailSources.css';
import './watchedFolders.css';

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
const STATUS_PILL = { Active: ['p-ok', 'Active'], Paused: ['p-n', 'Paused'], NeedsAttention: ['p-bad', 'Needs attention'] } as const;
const RESULT_PILL: Record<string, string> = { Imported: 'p-ok', Failed: 'p-bad', Skipped: 'p-n' };

function StatusPill({ status }: { status: string }) {
  const [tone, label] = STATUS_PILL[status as keyof typeof STATUS_PILL] ?? ['p-n', status];
  return <span className={`pill ${tone}`}>{label}</span>;
}

/** Integrations > Watched folders (S-009D client). */
export function WatchedFoldersPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const sources = useFolderSources();
  const settings = useFolderIntakeSettings();
  const activity = useFolderActivity(sources.data?.map((s) => s.id));
  const toggle = useToggleFolderSource();
  const checkAgain = useCheckFolderAgain();
  const remove = useDeleteFolderSource();
  const [dialog, setDialog] = useState<{ open: boolean; source: FolderSourceDto | null }>({ open: false, source: null });
  const [confirmDelete, setConfirmDelete] = useState<FolderSourceDto | null>(null);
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
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'The request failed.' });
    }
  }

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Watched folders" />
          <h1>Watched folders</h1>
          <p className="sub">PDF, JPG and PNG files dropped into a folder on the Bold IDP server are imported and auto-classified.</p>
        </div>
      </div>

      <IntegrationsTabs current="sources" />
      <IntegrationSourcesTabs current="folders" />
      {canManage ? <div className="bar"><button type="button" className="button primary" onClick={() => setDialog({ open: true, source: null })}>Add watched folder</button></div> : null}

      {settings.data && !settings.data.enabled ? (
        <p className="schema-editor__banner schema-editor__banner--warning email-sources__banner" role="note">
          Watched folders are not configured on this server. An administrator must set <code>FolderIntake:AllowedRoots</code> to the folders Bold IDP may read, then restart the server.
        </p>
      ) : null}

      {attention.length > 0 ? (
        <div className="schema-editor__banner schema-editor__banner--error email-sources__banner" role="status">
          <b>{attention.length} watched folder{attention.length > 1 ? 's' : ''} stopped importing.</b> Fix the problem shown, then click Check again. Files stay in the folder until then.
        </div>
      ) : null}

      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone} email-sources__banner`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {sources.isError ? (
        <ErrorState title="Watched folders unavailable" description={sources.error instanceof Error ? sources.error.message : 'Failed to load watched folders.'} onRetry={() => { void sources.refetch(); }} />
      ) : sources.isPending ? (
        <LoadingState title="Loading watched folders" />
      ) : items.length === 0 ? (
        <EmptyState title="No watched folders yet" description="Add one to import files that scanners or other systems save to a folder." />
      ) : (
        <>
          <p className="muted email-sources__summary">{active} of {items.length} active</p>
          <div className="tw">
            <table aria-label="Watched folders">
              <thead>
                <tr><th>Folder</th><th>Files</th><th>After import</th><th>Status</th><th>Imported today</th><th>Last checked</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.name}</b><br /><small className="watched-folders__path">{s.path}{s.includeSubfolders ? ' (and subfolders)' : ''}</small></td>
                    <td>{s.fileTypes.join(', ')}{s.namePattern ? <><br /><small className="muted">Named {s.namePattern}</small></> : null}<br /><small className="muted">Every {pollLabel(s.pollIntervalMinutes)}</small></td>
                    <td>{afterImportLabel(s)}<br /><small className="muted">Failures: {s.failedFolder}</small></td>
                    <td><StatusPill status={s.status} />{s.status === 'NeedsAttention' && s.connectionError ? <><br /><small className="muted">{s.connectionError}</small></> : null}</td>
                    <td>{s.importedToday}</td>
                    <td>{when(s.lastCheckedOn)}</td>
                    <td className="email-sources__actions">
                      {s.status === 'NeedsAttention' ? (
                        <button type="button" className="button primary" disabled={checkAgain.isPending}
                          onClick={() => { void run(() => checkAgain.mutateAsync(s.id), `${s.name} will be checked again within a minute.`); }}>Check again</button>
                      ) : null}
                      {canManage ? <button type="button" className="secondary-button" aria-label={`Edit ${s.name}`} onClick={() => setDialog({ open: true, source: s })}>Edit</button> : null}
                      <button type="button" className="secondary-button" aria-label={`${s.enabled ? 'Pause' : 'Resume'} ${s.name}`} disabled={toggle.isPending}
                        onClick={() => { void run(() => toggle.mutateAsync({ id: s.id, enabled: !s.enabled }), s.enabled ? `${s.name} paused. New files stay in the folder.` : `${s.name} resumed.`); }}>
                        {s.enabled ? 'Pause' : 'Resume'}
                      </button>
                      {canManage ? <button type="button" className="secondary-button" aria-label={`Delete ${s.name}`} onClick={() => setConfirmDelete(s)}>Delete</button> : null}
                      {s.enabled && s.status !== 'NeedsAttention' ? (
                        <button type="button" className="secondary-button" aria-label={`Sync ${s.name}`} disabled={checkAgain.isPending}
                          onClick={() => { void run(() => checkAgain.mutateAsync(s.id), `${s.name} will be checked within a minute.`); }}>Sync</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted email-sources__note">A file is moved or deleted only after it is imported. Files that keep failing are moved to the failure subfolder.</p>
        </>
      )}

      <h2 className="email-sources__heading">Folder activity</h2>
      {activity.isError ? (
        <p className="muted">Activity is unavailable right now.</p>
      ) : !activity.data ? (
        <p className="muted">{items.length === 0 && !sources.isPending ? 'No files have been checked yet.' : 'Loading activity…'}</p>
      ) : activity.data.items.length === 0 ? (
        <p className="muted">No files have been checked yet.</p>
      ) : (
        <div className="tw">
          <table aria-label="Folder activity">
            <thead><tr><th>When</th><th>Folder</th><th>File</th><th>Result</th><th>Details</th></tr></thead>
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

      <WatchedFolderDialog open={dialog.open} source={dialog.source} onClose={() => setDialog({ open: false, source: null })} />

      {confirmDelete ? (
        <div className="review-dialog__overlay" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmDelete(null); }}>
          <div className="review-dialog" role="alertdialog" aria-modal="true" aria-labelledby="wf-delete-title">
            <header className="review-dialog__header"><h2 id="wf-delete-title" className="review-dialog__title">Delete {confirmDelete.name}?</h2></header>
            <div className="review-dialog__body">
              <p>Bold IDP stops watching this folder. Files in the folder are not changed, and documents already imported are kept.</p>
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
