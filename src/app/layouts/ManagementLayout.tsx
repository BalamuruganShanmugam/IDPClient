import { Outlet } from 'react-router-dom';
import { AppManagementLayout } from '@/shared/components/Shell';

export function ManagementLayout() {
  return (
    <AppManagementLayout>
      <Outlet />
    </AppManagementLayout>
  );
}
