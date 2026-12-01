import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExportStatusBadge } from './ExportStatusBadge';
import { canRetryExport, formatPayload } from './exportsApi';
import { useExportAttempts, useExportDetail, useExportHistory, useRetryExport } from './useExportQueries';

type Tab = 'Summary' | 'History' | 'Attempts' | 'Payload';
const TABS: Tab[] = ['Summary', 'History', 'Attempts', 'Payload'];
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
const dash = (value?: string | number | null) => (value === null || value === undefined || value === '' ? '—' : String(value));

/** Side drawer for one export: Summary, History, Attempts and Payload, with Retry for FailedPermanent. */
export function ExportDrawer({ exportId, onClose }: { exportId: string | null; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('Summary');
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const detail = useExportDetail(exportId);
  const history = useExportHistory(exportId, tab === 'History');
  const attempts = useExportAttempts(exportId, tab === 'Attempts' || tab === 'Payload');
  const retry = useRetryExport();
  const retrying = useRef(false);
  const [retryMessage, setRetryMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => { setTab('Summary'); setRetryMessage(null); retry.reset(); }, [exportId]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new status (or a different export) means a fresh retry is allowed again.
  useEffect(() => { retrying.current = false; }, [exportId, detail.data?.status]);

  useEffect(() => {
    if (!exportId) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => { previous?.focus?.(); };
  }, [exportId]);

  if (!exportId) return null;

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') { event.stopPropagation(); closeRef.current(); return; }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) { event.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  const data = detail.data;
  const retryable = canRetryExport(data?.status);

  async function doRetry() {
    // A ref, not isPending: a fast double click runs both handlers before React re-renders.
    if (!data || retrying.current) return;
    retrying.current = true;
    setRetryMessage(null);
    try {
      const result = await retry.mutateAsync({ id: data.id, status: data.status });
      setRetryMessage({ tone: 'success', text: `Export queued again (attempt ${result.attempt}).` });
      // Stay locked after a success: the button disappears once the refetched status is no longer FailedPermanent.
      return;
    } catch (error) {
      setRetryMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Retry failed.' });
    }
    retrying.current = false;
  }

  return createPortal(
    <div className="export-drawer__overlay" onKeyDown={onKeyDown}>
      <div ref={panel} className="export-drawer" role="dialog" aria-modal="true" aria-label="Export details" tabIndex={-1}>
        <header className="export-drawer__header">
          <div>
            <h2 className="export-drawer__title">{data?.documentName ?? 'Export'}</h2>
            {data ? <ExportStatusBadge status={data.status} /> : null}
          </div>
          <div className="export-drawer__actions">
            {retryable ? (
              <button type="button" className="primary-button" disabled={retry.isPending} onClick={() => void doRetry()}>
                {retry.isPending ? 'Retrying…' : 'Retry'}
              </button>
            ) : null}
            <button type="button" className="review-dialog__close" aria-label="Close export details" onClick={onClose}>×</button>
          </div>
        </header>

        {retryMessage ? <p role={retryMessage.tone === 'error' ? 'alert' : 'status'} className={`review-save-notice review-save-notice--${retryMessage.tone}`}>{retryMessage.text}</p> : null}

        <div className="tabs" role="tablist" aria-label="Export sections">
          {TABS.map((name) => (
            <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>{name}</button>
          ))}
        </div>

        <div className="export-drawer__body">
          {detail.isError ? (
            <p role="alert">{detail.error instanceof Error ? detail.error.message : 'Unable to load this export.'} <button type="button" className="secondary-button" onClick={() => void detail.refetch()}>Try again</button></p>
          ) : !data ? <p>Loading…</p> : null}

          {data && tab === 'Summary' ? (
            <dl className="export-drawer__list">
              <div><dt>Destination</dt><dd>{dash(data.destination?.name)}</dd></div>
              <div><dt>Mapping</dt><dd>{dash(data.mapping?.id)}{data.mapping?.version ? ` (v${data.mapping.version})` : ''}</dd></div>
              <div><dt>Attempts</dt><dd>{data.attempts} / {data.maximumAttempts}</dd></div>
              <div><dt>Failure</dt><dd>{dash(data.failureReason)}</dd></div>
              <div><dt>Last attempt</dt><dd>{when(data.lastAttemptOn)}</dd></div>
              <div><dt>Created</dt><dd>{when(data.createdOn)}</dd></div>
              <div><dt>Updated</dt><dd>{when(data.updatedOn)}</dd></div>
              <div><dt>Correlation ID</dt><dd className="mono">{dash(data.correlationId)}</dd></div>
              <div><dt>Payload hash</dt><dd className="mono">{dash(data.payloadHash)}</dd></div>
            </dl>
          ) : null}

          {data && tab === 'History' ? (
            history.isError ? <p role="alert">Unable to load the history.</p>
              : history.isPending ? <p>Loading…</p>
              : (history.data?.length ?? 0) === 0 ? <p>No events yet.</p>
              : <ol className="export-drawer__timeline">{history.data!.map((event, index) => (
                  <li key={`${event.timestamp}-${index}`}><strong>{event.event ?? 'Event'}</strong> <span className="muted">{when(event.timestamp)}</span>{event.detail ? <div>{event.detail}</div> : null}</li>
                ))}</ol>
          ) : null}

          {data && tab === 'Attempts' ? (
            attempts.isError ? <p role="alert">Unable to load the attempts.</p>
              : attempts.isPending ? <p>Loading…</p>
              : (attempts.data?.attempts?.length ?? 0) === 0 ? <p>No delivery attempts yet.</p>
              : (
                <table className="export-drawer__table">
                  <thead><tr><th>#</th><th>Result</th><th>Code</th><th>Started</th><th>Duration</th><th>Reason</th></tr></thead>
                  <tbody>{attempts.data!.attempts!.map((attempt) => (
                    <tr key={attempt.attemptNumber}>
                      <td>{attempt.attemptNumber}</td><td>{dash(attempt.result)}</td><td>{dash(attempt.responseCode)}</td>
                      <td>{when(attempt.startedAt)}</td><td>{Math.round(attempt.durationMs)} ms</td><td>{dash(attempt.failureReason)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )
          ) : null}

          {data && tab === 'Payload' ? (
            attempts.isError ? <p role="alert">Unable to load the payload.</p>
              : attempts.isPending ? <p>Loading…</p>
              : (
                <>
                  <p className="muted">Immutable snapshot. Hash: <span className="mono">{dash(attempts.data?.payloadHash)}</span></p>
                  <h3>Payload snapshot</h3>
                  <pre className="mono export-drawer__pre" aria-label="Payload snapshot">{formatPayload(attempts.data?.payloadSnapshot) || 'No payload stored.'}</pre>
                  {(attempts.data?.attempts ?? []).map((attempt) => (
                    <details key={attempt.attemptNumber}>
                      <summary>Attempt {attempt.attemptNumber}: request and response</summary>
                      <h4>Request</h4>
                      <pre className="mono export-drawer__pre">{formatPayload(attempt.requestPayload) || '—'}</pre>
                      <h4>Response</h4>
                      <pre className="mono export-drawer__pre">{formatPayload(attempt.responsePayload) || '—'}</pre>
                    </details>
                  ))}
                </>
              )
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
