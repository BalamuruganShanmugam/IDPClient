import { Outlet } from 'react-router-dom';
import { AppDashboardLayout } from '@/shared/components/Shell';

export function DashboardLayout() {
  return (
    <AppDashboardLayout>
      <Outlet />
    </AppDashboardLayout>
  );
}
