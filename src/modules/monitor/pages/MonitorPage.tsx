import { Navigate, useLocation } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

/**
 * Monitor is now part of Analytics (Live health, Transactions and Errors tabs). Old /monitor links and bookmarks land on the
 * same tab with the same filters: /monitor -> /analytics?tab=health, /monitor?tab=transactions&stage=Extract ->
 * /analytics?tab=transactions&stage=Extract.
 */
export function MonitorPage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const tab = params.get('tab');
  if (!tab || tab === 'overview') params.set('tab', 'health');
  return <Navigate to={`${AppRoutes.analytics}?${params.toString()}`} replace />;
}
