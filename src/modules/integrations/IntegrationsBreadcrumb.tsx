import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

/** "Integrations › <page>" above the page title of every Integrations sub-page. */
export function IntegrationsBreadcrumb({ current }: { current: string }) {
  return (
    <nav className="page-crumb" aria-label="Breadcrumb">
      <Link to={AppRoutes.integrations}>Integrations</Link>
      <span className="page-crumb__sep" aria-hidden="true">›</span>
      <span aria-current="page">{current}</span>
    </nav>
  );
}
