import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useAppSelector } from '@/store/hooks';

export function ProtectedRoute() {
  const location = useLocation();
  const isAuthenticated = useAppSelector((state) => state.auth.status === 'authenticated');

  if (!isAuthenticated) {
    return <Navigate to={AppRoutes.login} replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
