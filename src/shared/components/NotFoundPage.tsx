import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

export function NotFoundPage() {
  return (
    <div className="panel card" style={{ maxWidth: 640, margin: '64px auto' }}>
      <h1>Page not found</h1>
      <p className="muted">The requested route does not exist in the scaffold.</p>
      <Link to={AppRoutes.dashboard}>Go to dashboard</Link>
    </div>
  );
}
