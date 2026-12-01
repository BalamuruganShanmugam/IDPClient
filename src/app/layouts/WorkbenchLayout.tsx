import { Outlet } from 'react-router-dom';
import { AppWorkbenchLayout } from '@/shared/components/Shell';

export function WorkbenchLayout() {
  return (
    <AppWorkbenchLayout>
      <Outlet />
    </AppWorkbenchLayout>
  );
}
