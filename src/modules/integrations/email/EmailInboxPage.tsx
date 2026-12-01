import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EmailActivityTab } from './EmailActivityTab';
import { EmailSetupWizard } from './EmailSetupWizard';
import { findEmailSource, getEmailSource } from './emailIntakeApi';
import { DEFAULT_EMAIL_CONFIG, parseEmailConfig, type EmailSourceConfig, type EmailSourceRecord } from './emailSourceTypes';
import './EmailInboxPage.css';

type Tab = 'setup' | 'activity';

/**
 * Email inbox source: a 5-step setup (connect, folder and schedule, filters, after import, review and test)
 * and an Activity tab with one row per imported email. Phase 1 supports Microsoft 365 via Microsoft Graph.
 */
export function EmailInboxPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('setup');
  const [source, setSource] = useState<EmailSourceRecord | null>(null);
  const [config, setConfig] = useState<EmailSourceConfig>({ ...DEFAULT_EMAIL_CONFIG });
  const [sourceName, setSourceName] = useState('Email inbox');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;
    findEmailSource()
      .then((existing) => {
        if (cancelled || !existing) return;
        setSource(existing);
        setConfig(parseEmailConfig(existing.configurationJson));
        setSourceName(existing.name);
        if (existing.isEnabled) setTab('activity');
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Could not load the email source.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshSource = useCallback(async () => {
    if (!source) return;
    try {
      setSource(await getEmailSource(source.id));
    } catch {
      // Keep the last known state; the activity tab shows its own errors.
    }
  }, [source]);

  const status = !source ? 'Not set up' : source.status === 'Error' ? 'Last check failed' : source.isEnabled ? 'Active' : source.status === 'Draft' ? 'Draft' : 'Paused';
  const dotClass = source?.status === 'Error' ? ' email-inbox__dot--error' : source?.isEnabled ? ' email-inbox__dot--on' : '';

  return (
    <div className="email-inbox">
      <div className="email-inbox__crumb">
        <button type="button" onClick={() => navigate(AppRoutes.integrations)}>Integrations</button> / Sources / Email inbox
      </div>
      <div className="email-inbox__head">
        <div>
          <h1>Email inbox</h1>
          <p className="email-inbox__sub">Read attachments from a mailbox and turn each one into a document.</p>
        </div>
        <div className="email-inbox__state" aria-label="Inbox status">
          <span className={`email-inbox__dot${dotClass}`} />
          <span>{status}</span>
        </div>
      </div>

      <div className="email-inbox__tabs" role="tablist" aria-label="Email inbox">
        <button type="button" role="tab" aria-selected={tab === 'setup'} className={`email-inbox__tab${tab === 'setup' ? ' email-inbox__tab--on' : ''}`} onClick={() => setTab('setup')}>
          Setup
        </button>
        <button type="button" role="tab" aria-selected={tab === 'activity'} className={`email-inbox__tab${tab === 'activity' ? ' email-inbox__tab--on' : ''}`} onClick={() => setTab('activity')}>
          Activity
        </button>
      </div>

      {loadError && (
        <div className="email-error" role="alert" style={{ marginBottom: 16 }}>
          {loadError} You can still fill in the setup; saving needs the server.
        </div>
      )}

      {loading ? (
        <p className="email-pane__hint">Loading…</p>
      ) : tab === 'setup' ? (
        <EmailSetupWizard
          config={config}
          onConfigChange={setConfig}
          sourceName={sourceName}
          onSourceNameChange={setSourceName}
          source={source}
          onSaved={setSource}
          onActivated={() => {
            void (async () => {
              if (source) {
                await refreshSource();
              } else {
                const created = await findEmailSource().catch(() => null);
                if (created) setSource(created);
              }
              setTab('activity');
            })();
          }}
        />
      ) : (
        <EmailActivityTab source={source} onSourceChanged={() => void refreshSource()} />
      )}
    </div>
  );
}
