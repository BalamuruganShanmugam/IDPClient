import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

type PlaceholderPageProps = {
  title: string;
  description: string;
};

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="panel card" style={{ maxWidth: 760 }}>
      <div className="badge">Foundation shell</div>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      <div className="divider" />
      <Link to={AppRoutes.dashboard}>Return to dashboard</Link>
    </div>
  );
}
