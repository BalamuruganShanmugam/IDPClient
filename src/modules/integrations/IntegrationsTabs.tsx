import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

/** Destinations and Environment variables tabs, as in the design template. */
export function IntegrationsTabs({ current }: { current: 'destinations' | 'env' }) {
  return (
    <div className="tabs" role="tablist" aria-label="Integrations sections">
      <Link role="tab" to={AppRoutes.integrationsDestinations} aria-selected={current === 'destinations'} className="tabs__link">Destinations</Link>
      <Link role="tab" to={AppRoutes.integrationsEnvironmentVariables} aria-selected={current === 'env'} className="tabs__link">Environment variables</Link>
    </div>
  );
}
