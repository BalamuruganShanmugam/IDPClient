import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { WATCHED_FOLDERS_ENABLED } from '@/modules/integrations/folders/watchedFoldersFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';

const SOURCES: Array<{ label: string; to?: string }> = [
  { label: 'Upload' },
  { label: EMAIL_SOURCES_ENABLED ? 'Email (Microsoft 365, Gmail)' : 'Email (Future)', to: EMAIL_SOURCES_ENABLED ? AppRoutes.integrationsEmailSources : undefined },
  { label: WATCHED_FOLDERS_ENABLED ? 'Watched folder (local)' : 'Watched folder (Future)', to: WATCHED_FOLDERS_ENABLED ? AppRoutes.integrationsWatchedFolders : undefined },
  { label: SFTP_SOURCES_ENABLED ? 'SFTP server' : 'SFTP server (Future)', to: SFTP_SOURCES_ENABLED ? AppRoutes.integrationsSftpSources : undefined },
  { label: API_SOURCES_ENABLED ? 'REST API' : 'REST API (Future)', to: API_SOURCES_ENABLED ? AppRoutes.integrationsApiSources : undefined },
  { label: 'SharePoint (Future)' },
  { label: 'Cloud Storage (Future)' },
];
const DESTINATIONS = ['REST API', 'Database', 'CSV Export', 'Enterprise Connectors'];

const FIRST_ENABLED_SOURCE =
  (EMAIL_SOURCES_ENABLED && AppRoutes.integrationsEmailSources) ||
  (WATCHED_FOLDERS_ENABLED && AppRoutes.integrationsWatchedFolders) ||
  (SFTP_SOURCES_ENABLED && AppRoutes.integrationsSftpSources) ||
  (API_SOURCES_ENABLED && AppRoutes.integrationsApiSources) ||
  null;

function PlannedCard({ title, description, items, children }: { title: string; description: string; items: string[]; children?: ReactNode }) {
  return (
    <section className="card integrations-card" aria-labelledby={`integrations-${title}`}>
      <h2 id={`integrations-${title}`}>{title}</h2>
      <p className="muted">{description}</p>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
      <p className="integrations-card__footer"><span className="pill p-warn">Coming Soon</span> {children}</p>
    </section>
  );
}

type IntegrationsTab = 'sources' | 'destinations';

export function IntegrationsPage() {
  const [activeTab, setActiveTab] = useState<IntegrationsTab>('sources');

  return (
    <>
      <div className="ph">
        <div>
          <h1>Integrations</h1>
          <p className="sub">Manage document sources and export destinations.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Integrations sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sources'}
          className="tabs__link"
          style={{ background: 'none', borderTop: 'none', borderLeft: 'none', borderRight: 'none', cursor: 'pointer', font: 'inherit' }}
          onClick={() => setActiveTab('sources')}
        >
          Sources
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'destinations'}
          className="tabs__link"
          style={{ background: 'none', borderTop: 'none', borderLeft: 'none', borderRight: 'none', cursor: 'pointer', font: 'inherit' }}
          onClick={() => setActiveTab('destinations')}
        >
          Destinations
        </button>
      </div>

      {activeTab === 'sources' ? (
        <section className="card integrations-card" role="tabpanel" aria-labelledby="integrations-Sources">
          <h2 id="integrations-Sources">Sources</h2>
          <p className="muted">Configure how documents enter the platform.</p>
          <ul>
            {SOURCES.map((item) => (
              <li key={item.label}>
                {item.to ? <Link to={item.to}>{item.label}</Link> : item.label}
              </li>
            ))}
          </ul>
          <p className="integrations-card__footer">
            {FIRST_ENABLED_SOURCE ? (
              <Link className="button primary" to={FIRST_ENABLED_SOURCE}>Open Sources</Link>
            ) : (
              <span className="pill p-warn">Coming Soon</span>
            )}
            <Link className="button secondary" to={AppRoutes.integrationsEnvironmentVariables}>Open Environment variables</Link>
          </p>
        </section>
      ) : (
        <PlannedCard title="Destinations" description="Configure where processed results are delivered." items={DESTINATIONS}>
          <Link className="button primary" to={AppRoutes.integrationsDestinations}>Open Destinations</Link>
          <Link className="button secondary" to={AppRoutes.integrationsEnvironmentVariables}>Open Environment variables</Link>
        </PlannedCard>
      )}
    </>
  );
}
