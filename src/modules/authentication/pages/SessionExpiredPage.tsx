import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

export function SessionExpiredPage() {
  return (
    <div className="panel card" style={{ maxWidth: 560, margin: '64px auto' }}>
      <h1>Session expired</h1>
      <p className="muted">Your session is no longer available. Please sign in again.</p>
      <Link to={AppRoutes.login}>Go to login</Link>
    </div>
  );
}
