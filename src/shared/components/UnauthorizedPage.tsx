import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

export function UnauthorizedPage() {
  return (
    <div className="panel card" style={{ maxWidth: 640, margin: '64px auto' }}>
      <h1>Unauthorized</h1>
      <p className="muted">You do not have permission to view this screen.</p>
      <Link to={AppRoutes.dashboard}>Return to dashboard</Link>
    </div>
  );
}
