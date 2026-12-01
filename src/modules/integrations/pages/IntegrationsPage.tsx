import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EXPORTS_ENABLED } from '@/features/review-workspace/fieldReview/exportsFlag';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { WATCHED_FOLDERS_ENABLED } from '@/modules/integrations/folders/watchedFoldersFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';

const SOURCES = [
  'Upload',
  EMAIL_SOURCES_ENABLED ? 'Email (Microsoft 365, Gmail)' : 'Email (Future)',
  WATCHED_FOLDERS_ENABLED ? 'Watched folder (local)' : 'Watched folder (Future)',
  SFTP_SOURCES_ENABLED ? 'SFTP server' : 'SFTP server (Future)',
  API_SOURCES_ENABLED ? 'REST API' : 'REST API (Future)',
  'SharePoint (Future)',
  'Cloud Storage (Future)',
];
const DELIVERY_ITEMS = ['Export Job Status', 'Retry Failed Deliveries', 'Delivery History'];
const DESTINATIONS = ['REST API', 'Database', 'CSV Export', 'Enterprise Connectors'];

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

export function IntegrationsPage() {
  return (
    <>
      <div className="ph">
        <div>
          <h1>Integrations</h1>
          <p className="sub">Manage document sources, export destinations and delivery operations.</p>
        </div>
      </div>

      <div className="integrations-cards">
        <section className="card integrations-card" aria-labelledby="integrations-Sources">
          <h2 id="integrations-Sources">Sources</h2>
          <p className="muted">Configure how documents enter the platform.</p>
          <ul>{SOURCES.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="integrations-card__footer">
            {EMAIL_SOURCES_ENABLED ? <Link className="button primary" to={AppRoutes.integrationsEmailSources}>Open Email sources</Link> : null}
            {WATCHED_FOLDERS_ENABLED ? <Link className="button secondary" to={AppRoutes.integrationsWatchedFolders}>Open Watched folders</Link> : null}
            {SFTP_SOURCES_ENABLED ? <Link className="button secondary" to={AppRoutes.integrationsSftpSources}>Open SFTP sources</Link> : null}
            {API_SOURCES_ENABLED ? <Link className="button secondary" to={AppRoutes.integrationsApiSources}>Open REST API sources</Link> : null}
            {!EMAIL_SOURCES_ENABLED && !WATCHED_FOLDERS_ENABLED && !SFTP_SOURCES_ENABLED && !API_SOURCES_ENABLED ? <span className="pill p-warn">Coming Soon</span> : null}
          </p>
        </section>
        <PlannedCard title="Destinations" description="Configure where processed results are delivered." items={DESTINATIONS}>
          <Link className="button primary" to={AppRoutes.integrationsDestinations}>Open Destinations</Link>
          <Link className="button secondary" to={AppRoutes.integrationsEnvironmentVariables}>Open Environment variables</Link>
        </PlannedCard>
        <section className="card integrations-card" aria-labelledby="integrations-Deliveries">
          <h2 id="integrations-Deliveries">Deliveries</h2>
          <p className="muted">Track export jobs, retries and delivery execution.</p>
          <ul>{DELIVERY_ITEMS.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="integrations-card__footer">
            {EXPORTS_ENABLED ? <Link className="button primary" to={AppRoutes.integrationsDeliveries}>Open Deliveries</Link> : <span className="pill p-warn">Coming Soon</span>}
          </p>
        </section>
      </div>
    </>
  );
}
