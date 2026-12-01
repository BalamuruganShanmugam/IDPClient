import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { ApiError, errorText } from '@/services/apiClient';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { ApiSourceForm } from './ApiSourceForm';
import { ConfirmDialog, ConnectionDetailsDialog, DeleteSourceDialog, RegenerateDialog } from './ApiSourceDialogs';
import { ConnectionDetails, hasUncopied, type CredentialKind, type Revealed } from './ConnectionDetails';
import { draftFromSource, fullEndpoint, newApiSourceDraft, validateApiSourceDraft, when, type ApiSourceDraft, type GracePeriod } from './apiSourceRules';
import type { ApiSourceDto } from './apiSourcesApi';
import {
  useApiIntakeSettings, useApiSource, useApiSourceRequests, useApiSources, useCanManageApiSources, useCreateApiSource, useDeleteApiSource,
  useRegenerate, useRevokePrevious, useSetApiSourceEnabled, useSetSigning, useUpdateApiSource,
} from './useApiSources';
import './apiSources.css';

type Tab = 'connection' | 'activity' | 'settings';
type Message = { tone: 'success' | 'error'; text: string };
type Dialog =
  | { type: 'leave'; next: () => void }
  | { type: 'regenerate'; kind: CredentialKind }
  | { type: 'revoke'; kind: CredentialKind }
  | { type: 'signingOff' }
  | { type: 'delete' }
  | null;

const LABEL: Record<CredentialKind, string> = { apiKey: 'API key', hmacSecret: 'HMAC secret' };

/** One-time values handed from the create screen to the source screen. Memory only (never browser storage or history); removed when read. */
const handOver = new Map<string, Revealed>();

/** New source (/integrations/api-sources/new) and existing source (/integrations/api-sources/:sourceId). */
export function ApiSourceDetailPage() {
  const { sourceId } = useParams();
  const isNew = !sourceId;
  const navigate = useNavigate();
  const canManage = useCanManageApiSources();
  const settings = useApiIntakeSettings();
  const list = useApiSources();
  const source = useApiSource(sourceId);
  const create = useCreateApiSource();
  const update = useUpdateApiSource();
  const setSigning = useSetSigning();
  const regenerate = useRegenerate();
  const revoke = useRevokePrevious();
  const setEnabled = useSetApiSourceEnabled();
  const remove = useDeleteApiSource();

  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [draft, setDraft] = useState<ApiSourceDraft>(newApiSourceDraft);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>('connection');
  const [dialog, setDialog] = useState<Dialog>(null);
  // Just-created source; its one-time values live only in this memory state while the popup is open.
  const [created, setCreated] = useState<{ source: ApiSourceDto; revealed: Revealed } | null>(null);

  // After create, the new source's one-time values are waiting in handOver.
  useEffect(() => {
    const waiting = sourceId ? handOver.get(sourceId) : undefined;
    if (sourceId && waiting) {
      handOver.delete(sourceId);
      setRevealed(waiting);
      setMessage({ tone: 'success', text: 'Source created. Copy the credentials now.' });
    }
  }, [sourceId]);

  useEffect(() => {
    if (source.data && loadedId !== source.data.id) {
      setDraft(draftFromSource(source.data));
      setLoadedId(source.data.id);
    }
  }, [source.data, loadedId]);

  // UI-05: warn before closing the browser tab while a secret is not copied.
  useEffect(() => {
    if (!hasUncopied(revealed)) return undefined;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [revealed]);

  /** UI-05: in-page navigation asks first when a shown-once value was not copied. */
  function guard(next: () => void) {
    if (hasUncopied(revealed)) {
      setDialog({ type: 'leave', next });
      return;
    }
    setRevealed(null);
    next();
  }

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await action();
      if (success) setMessage({ tone: 'success', text: success });
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length) setErrors(Object.fromEntries(error.fieldErrors.map((e) => [e.field, e.message])));
      setMessage({ tone: 'error', text: errorText(error) });
    }
  }

  async function onSave() {
    const otherNames = (list.data ?? []).filter((s) => s.id !== sourceId).map((s) => s.name);
    const found = validateApiSourceDraft(draft, otherNames);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage({ tone: 'error', text: 'Fix the highlighted fields.' });
      return;
    }

    if (isNew) {
      await run(async () => {
        const created = await create.mutateAsync(draft);
        const next: Revealed = { sourceId: created.source.id, apiKey: created.apiKey, hmacSecret: created.hmacSecret ?? undefined, copiedKey: false, copiedSecret: false };
        setCreated({ source: created.source, revealed: next });
      }, '');
      return;
    }

    const current = source.data as ApiSourceDto;
    if (current.signingEnabled && !draft.signingEnabled) {
      setDialog({ type: 'signingOff' });
      return;
    }

    await run(async () => {
      await update.mutateAsync({ id: current.id, draft });
      if (!current.signingEnabled && draft.signingEnabled) {
        const result = await setSigning.mutateAsync({ id: current.id, on: true });
        const value = 'value' in result ? result.value : '';
        setRevealed({ sourceId: current.id, hmacSecret: value, copiedKey: true, copiedSecret: false });
      }
    }, !current.signingEnabled && draft.signingEnabled ? 'Signing is on. Copy the new HMAC secret.' : 'Changes saved.');
  }

  function onCancel() {
    if (isNew) {
      navigate(AppRoutes.integrationsApiSources);
      return;
    }
    if (source.data) setDraft(draftFromSource(source.data));
    setErrors({});
    setMessage({ tone: 'success', text: 'Changes discarded.' });
  }

  function onCopied(kind: CredentialKind) {
    setRevealed((r) => (r ? { ...r, copiedKey: kind === 'apiKey' ? true : r.copiedKey, copiedSecret: kind === 'hmacSecret' ? true : r.copiedSecret } : r));
  }

  const backToList = () => guard(() => navigate(AppRoutes.integrationsApiSources));

  if (!isNew && source.isError) {
    return <ErrorState title="REST API source unavailable" description={errorText(source.error, 'The source could not be loaded.')} onRetry={() => { void source.refetch(); }} />;
  }

  if (!isNew && (source.isPending || !source.data)) {
    return <LoadingState title="Loading REST API source" />;
  }

  const current = source.data;
  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current={isNew ? 'New REST API source' : current?.name ?? ''} />
          <h1>
            {isNew ? 'New REST API source' : current?.name}{' '}
            {current ? (current.enabled ? <span className="pill p-ok">Active</span> : <span className="pill p-n">Disabled</span>) : null}
          </h1>
          <p className="sub">{isNew ? 'Set up how another system sends documents to Bold IDP.' : `Created ${when(current?.createdOn)} · ${current?.description || 'No description'}`}</p>
        </div>
        <button type="button" className="secondary-button" onClick={backToList}>Back to sources</button>
      </div>

      {!canManage ? <p className="schema-editor__banner" role="note">View only. Changing sources needs the Integrations.Manage permission.</p> : null}
      {message ? (
        <p className={`schema-editor__banner schema-editor__banner--${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      ) : null}

      {!isNew ? (
        <div className="api-source-tabs" role="tablist">
          {(['connection', 'activity', 'settings'] as Tab[]).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => guard(() => setTab(t))}>
              {t === 'connection' ? 'Connection' : t === 'activity' ? 'Activity' : 'Settings'}
            </button>
          ))}
        </div>
      ) : null}

      {isNew || tab === 'connection' ? (
        <div className="api-source-split">
          <ApiSourceForm
            draft={draft}
            errors={errors}
            readOnly={!canManage}
            isNew={isNew}
            saving={create.isPending || update.isPending || setSigning.isPending || list.isPending}
            maxPages={settings.data?.maxPagesPerDocument ?? 500}
            onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
            onSave={() => { void onSave(); }}
            onCancel={onCancel}
          />
          <ConnectionDetails
            source={current}
            settings={settings.data}
            previewSigning={draft.signingEnabled}
            revealed={revealed}
            canManage={canManage}
            onCopied={onCopied}
            onRegenerate={(kind) => setDialog({ type: 'regenerate', kind })}
            onRevoke={(kind) => setDialog({ type: 'revoke', kind })}
            onDone={() => guard(() => setMessage(null))}
            onNotice={(text) => setMessage({ tone: 'success', text })}
          />
        </div>
      ) : null}

      {!isNew && tab === 'activity' && current ? <ActivityTab source={current} /> : null}

      {!isNew && tab === 'settings' && current ? (
        <div className="api-source-kpis">
          <section className="card">
            <h2>Status</h2>
            <p className="muted">{current.enabled ? 'The source is accepting uploads.' : 'Uploads are refused with 403 SourceDisabled. Credentials are kept, so you can enable it again.'}</p>
            {canManage ? (
              <button type="button" className="secondary-button" disabled={setEnabled.isPending}
                onClick={() => { void run(() => setEnabled.mutateAsync({ id: current.id, on: !current.enabled }), current.enabled ? 'Source disabled. Uploads are refused with 403 SourceDisabled.' : 'Source enabled. Uploads are accepted again.'); }}>
                {current.enabled ? 'Disable source' : 'Enable source'}
              </button>
            ) : null}
          </section>
          <section className="card">
            <h2>Endpoint and IDs</h2>
            <p><small className="muted">Source ID</small><br /><code>{current.publicId}</code></p>
            <p><small className="muted">Status URL</small><br /><code>{fullEndpoint(current.endpointPath, settings.data?.publicBaseUrl)}/documents/{'{documentId}'}</code></p>
          </section>
          <section className="card">
            <h2>Delete source</h2>
            <p className="muted">Revokes the API key and HMAC secret at once. Documents already received are kept.</p>
            {canManage ? <button type="button" className="secondary-button" onClick={() => setDialog({ type: 'delete' })}>Delete source</button> : null}
          </section>
        </div>
      ) : null}

      {created ? (
        <ConnectionDetailsDialog
          source={created.source}
          settings={settings.data}
          revealed={created.revealed}
          onCopied={(kind) => setCreated((c) => (c ? { ...c, revealed: { ...c.revealed, copiedKey: kind === 'apiKey' ? true : c.revealed.copiedKey, copiedSecret: kind === 'hmacSecret' ? true : c.revealed.copiedSecret } } : c))}
          onNotice={(text) => setMessage({ tone: 'success', text })}
          onDone={() => { setCreated(null); navigate(AppRoutes.integrationsApiSources); }}
        />
      ) : null}

      {dialog?.type === 'leave' ? (
        <ConfirmDialog
          title="Leave without copying?"
          body="You haven't copied every value shown once. It can't be shown again; you would have to regenerate it."
          confirmLabel="Leave anyway"
          busy={false}
          onCancel={() => setDialog(null)}
          onConfirm={() => { const next = dialog.next; setDialog(null); setRevealed(null); next(); }}
        />
      ) : null}

      {dialog?.type === 'regenerate' && current ? (
        <RegenerateDialog
          kind={dialog.kind}
          busy={regenerate.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={(grace: GracePeriod) => {
            const kind = dialog.kind;
            setDialog(null);
            void run(async () => {
              const result = await regenerate.mutateAsync({ id: current.id, kind, grace });
              setRevealed({ sourceId: current.id, apiKey: kind === 'apiKey' ? result.value : undefined, hmacSecret: kind === 'hmacSecret' ? result.value : undefined, copiedKey: kind !== 'apiKey', copiedSecret: kind !== 'hmacSecret' });
              setTab('connection');
            }, `New ${LABEL[kind]} created. Copy it now.`);
          }}
        />
      ) : null}

      {dialog?.type === 'revoke' && current ? (
        <ConfirmDialog
          title={`Revoke the previous ${LABEL[dialog.kind]}?`}
          body="Requests that still use it are refused with 401 from now on."
          confirmLabel="Revoke now"
          busy={revoke.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => { const kind = dialog.kind; setDialog(null); void run(() => revoke.mutateAsync({ id: current.id, kind }), `Previous ${LABEL[kind]} revoked.`); }}
        />
      ) : null}

      {dialog?.type === 'signingOff' && current ? (
        <ConfirmDialog
          title="Turn off request signing?"
          body="The HMAC secret is deleted. Requests are then checked by API key only. Turning signing on later creates a new secret."
          confirmLabel="Turn off and save"
          busy={update.isPending || setSigning.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null);
            void run(async () => {
              await update.mutateAsync({ id: current.id, draft });
              await setSigning.mutateAsync({ id: current.id, on: false });
            }, 'Saved. Signing is off.');
          }}
        />
      ) : null}

      {dialog?.type === 'delete' && current ? (
        <DeleteSourceDialog
          name={current.name}
          signing={current.signingEnabled}
          busy={remove.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null);
            void run(async () => {
              await remove.mutateAsync(current.id);
              navigate(AppRoutes.integrationsApiSources);
            }, '');
          }}
        />
      ) : null}
    </>
  );
}

const RESULT_TONE = (r: { httpStatus: number; result: string }) =>
  r.httpStatus === 202 ? (r.result === 'Accepted' ? 'p-ok' : 'p-n') : r.httpStatus === 429 ? 'p-warn' : 'p-bad';

/** NFR-03: counters, last error and the last 100 requests. */
function ActivityTab({ source }: { source: ApiSourceDto }) {
  const requests = useApiSourceRequests(source.id, true);
  const [filter, setFilter] = useState<'All' | 'Accepted' | 'Rejected'>('All');
  const rows = (requests.data ?? []).filter((r) => filter === 'All' || (filter === 'Accepted' ? r.httpStatus === 202 : r.httpStatus !== 202));
  return (
    <>
      <div className="api-source-kpis">
        <div className="card"><small className="muted">Last received</small><b>{when(source.lastReceivedOn)}</b></div>
        <div className="card"><small className="muted">Accepted, last 24 hours</small><b>{source.accepted24h}</b></div>
        <div className="card"><small className="muted">Rejected, last 24 hours</small><b>{source.rejected24h}</b></div>
        <div className="card"><small className="muted">Accepted, last 7 days</small><b>{source.accepted7d}</b></div>
      </div>
      <p><b>Last error</b>{' '}
        <code>{source.lastError ? `${source.lastError.httpStatus} ${source.lastError.result} · ${when(source.lastError.occurredOn)} · ${source.lastError.callerIp}` : 'None'}</code>
      </p>
      <div className="review-dialog__actions" role="group" aria-label="Filter" style={{ justifyContent: 'flex-start' }}>
        {(['All', 'Accepted', 'Rejected'] as const).map((f) => (
          <button key={f} type="button" className={filter === f ? 'button primary' : 'secondary-button'} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      <p className="muted">Last 100 requests. Rejected requests create no document.</p>
      {requests.isError ? (
        <p className="muted">Activity is unavailable right now.</p>
      ) : (
        <div className="tw">
          <table aria-label="Requests">
            <thead><tr><th>Time</th><th>Result</th><th>HTTP</th><th>File</th><th>Pages</th><th>External reference</th><th>Document</th><th>Caller IP</th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={8} className="muted">{requests.isPending ? 'Loading…' : 'No requests match this filter.'}</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id}>
                  <td>{when(r.occurredOn)}</td>
                  <td><span className={`pill ${RESULT_TONE(r)}`}>{r.result}</span></td>
                  <td>{r.httpStatus}</td>
                  <td>{r.fileName ?? '—'}</td>
                  <td>{r.pages || '—'}</td>
                  <td>{r.externalReference ?? '—'}</td>
                  <td>{r.documentId ? <Link to={AppRoutes.documentWorkspace.replace(':documentId', r.documentId)}>{r.documentId.slice(0, 8)}</Link> : '—'}</td>
                  <td><code>{r.callerIp}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
