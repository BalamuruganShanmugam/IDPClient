import { useCallback, useEffect, useState } from 'react';
import { EmailApiError, getEmailRuns, pauseEmailSource, activateEmailSource, runEmailSourceNow } from './emailIntakeApi';
import { recentItems, totalsForLastDay, type EmailIntakeRun, type EmailSourceRecord } from './emailSourceTypes';

interface EmailActivityTabProps {
  source: EmailSourceRecord | null;
  onSourceChanged: () => void;
  /** Refresh interval in ms while the tab is open. */
  refreshMs?: number;
}

function formatTime(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function EmailActivityTab({ source, onSourceChanged, refreshMs = 30_000 }: EmailActivityTabProps) {
  const [runs, setRuns] = useState<EmailIntakeRun[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const sourceId = source?.id;

  const load = useCallback(async () => {
    if (!sourceId) return;
    try {
      setRuns(await getEmailRuns(sourceId, 50));
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load activity.');
    }
  }, [sourceId]);

  useEffect(() => {
    void load();
    if (!sourceId || refreshMs <= 0) return undefined;
    const timer = window.setInterval(() => void load(), refreshMs);
    return () => window.clearInterval(timer);
  }, [load, refreshMs, sourceId]);

  if (!source) {
    return (
      <div className="email-card">
        <h2 style={{ marginTop: 0, fontSize: 17 }}>No activity yet</h2>
        <p className="email-pane__hint">Finish the setup and turn the inbox on. Imported emails will show up here.</p>
      </div>
    );
  }

  const act = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(done);
      onSourceChanged();
      window.setTimeout(() => void load(), 3_000);
    } catch (actError) {
      const details = actError instanceof EmailApiError ? actError.details : [];
      setError([actError instanceof Error ? actError.message : 'Request failed.', ...details].join(' '));
    } finally {
      setBusy(false);
    }
  };

  const totals = totalsForLastDay(runs);
  const items = recentItems(runs);
  const lastFailure = runs.find((run) => run.status === 'Failed');

  return (
    <>
      <div className="email-stats">
        <div className="email-card email-stat"><small>Emails read (24 h)</small><b>{totals.emailsRead}</b></div>
        <div className="email-card email-stat"><small>Documents created</small><b>{totals.documentsCreated}</b></div>
        <div className="email-card email-stat"><small>Skipped by filters</small><b>{totals.emailsSkipped}</b></div>
        <div className="email-card email-stat"><small>Failed</small><b>{totals.emailsFailed}</b></div>
      </div>

      <div className="email-card">
        <div className="email-inbox__head" style={{ marginBottom: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>Recent emails</h2>
            <span className="email-muted">Last checked {formatTime(source.lastSyncAtUtc)} · {source.totalDocumentsIngested} documents in total</span>
          </div>
          <div className="email-foot__right">
            <button type="button" className="email-btn" disabled={busy} onClick={() => void act(() => runEmailSourceNow(source.id), 'Check requested. New emails appear here within a minute.')}>
              Check now
            </button>
            {source.isEnabled ? (
              <button type="button" className="email-btn" disabled={busy} onClick={() => void act(() => pauseEmailSource(source.id), 'Inbox paused.')}>Pause</button>
            ) : (
              <button type="button" className="email-btn email-btn--primary" disabled={busy} onClick={() => void act(() => activateEmailSource(source.id), 'Inbox turned on.')}>Turn on</button>
            )}
          </div>
        </div>

        {message && <div className="email-ok" role="status">{message}</div>}
        {error && <div className="email-error" role="alert">{error}</div>}
        {lastFailure && lastFailure === runs[0] && (
          <div className="email-error" role="alert">Last check failed: {lastFailure.errorMessage ?? 'unknown error'}</div>
        )}

        {items.length === 0 ? (
          <p className="email-pane__hint" style={{ marginTop: 16 }}>No emails imported yet. New emails are checked every few minutes, or choose Check now.</p>
        ) : (
          <table className="email-table" style={{ marginTop: 12 }}>
            <thead>
              <tr><th>Received</th><th>From</th><th>Subject</th><th>Attachments</th><th>Result</th></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={`${item.messageId}-${item.receivedAtUtc}`}>
                  <td>{formatTime(item.receivedAtUtc)}</td>
                  <td>{item.from || '—'}</td>
                  <td>{item.subject || '(no subject)'}</td>
                  <td>{item.attachments.length ? item.attachments.join(', ') : '—'}</td>
                  <td>
                    <span className={`email-pill email-pill--${item.outcome}`}>
                      {item.outcome === 'Imported' ? `${item.documentIds.length} document${item.documentIds.length === 1 ? '' : 's'}` : item.outcome}
                    </span>
                    {item.detail && <div className="email-muted">{item.detail}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
