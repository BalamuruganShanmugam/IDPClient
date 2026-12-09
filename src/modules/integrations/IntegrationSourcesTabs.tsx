import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { EMAIL_SOURCES_ENABLED } from '@/modules/integrations/email/emailSourcesFlag';
import { WATCHED_FOLDERS_ENABLED } from '@/modules/integrations/folders/watchedFoldersFlag';
import { SFTP_SOURCES_ENABLED } from '@/modules/integrations/sftp/sftpSourcesFlag';
import { API_SOURCES_ENABLED } from '@/modules/integrations/api-sources/apiSourcesFlag';

export type SourceTabKey = 'email' | 'folders' | 'sftp' | 'api';

export function IntegrationSourcesTabs({ current }: { current: SourceTabKey }) {
  const all: Array<{ key: SourceTabKey; label: string; to: string; enabled: boolean }> = [
    { key: 'email', label: 'Email sources', to: AppRoutes.integrationsEmailSources, enabled: EMAIL_SOURCES_ENABLED },
    { key: 'folders', label: 'Watched folders', to: AppRoutes.integrationsWatchedFolders, enabled: WATCHED_FOLDERS_ENABLED },
    { key: 'sftp', label: 'SFTP sources', to: AppRoutes.integrationsSftpSources, enabled: SFTP_SOURCES_ENABLED },
    { key: 'api', label: 'REST API sources', to: AppRoutes.integrationsApiSources, enabled: API_SOURCES_ENABLED },
  ];
  const tabs = all.filter((t) => t.enabled);

  if (tabs.length === 0) return null;

  return (
    <div className="tabs" role="tablist" aria-label="Source types">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          role="tab"
          to={tab.to}
          aria-selected={current === tab.key}
          className="tabs__link"
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
