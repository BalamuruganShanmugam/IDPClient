import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { WATCHED_FOLDERS_ENABLED } from '@/modules/integrations/folders/watchedFoldersFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';

const FIRST_ENABLED_SOURCE =
  (EMAIL_SOURCES_ENABLED && AppRoutes.integrationsEmailSources) ||
  (WATCHED_FOLDERS_ENABLED && AppRoutes.integrationsWatchedFolders) ||
  (SFTP_SOURCES_ENABLED && AppRoutes.integrationsSftpSources) ||
  (API_SOURCES_ENABLED && AppRoutes.integrationsApiSources) ||
  null;

/** Sources, Destinations and Environment variables tabs, as in the design template. */
export function IntegrationsTabs({ current }: { current: 'sources' | 'destinations' | 'env' }) {
  return (
    <div className="tabs" role="tablist" aria-label="Integrations sections">
      {FIRST_ENABLED_SOURCE ? (
        <Link role="tab" to={FIRST_ENABLED_SOURCE} aria-selected={current === 'sources'} className="tabs__link">Sources</Link>
      ) : null}
      <Link role="tab" to={AppRoutes.integrationsDestinations} aria-selected={current === 'destinations'} className="tabs__link">Destinations</Link>
      <Link role="tab" to={AppRoutes.integrationsEnvironmentVariables} aria-selected={current === 'env'} className="tabs__link">Environment variables</Link>
    </div>
  );
}
