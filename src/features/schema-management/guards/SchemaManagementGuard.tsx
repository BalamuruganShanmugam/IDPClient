import { Outlet } from 'react-router-dom';
import { UnauthorizedPage } from '@/shared/components/UnauthorizedPage';
import { useAppSelector } from '@/store/hooks';
import { hasPermission } from '@/app/access/roleAccess';

const AUTHORIZED_ROLES = new Set(['TenantAdmin', 'SchemaDesigner']);

/** True when the role, or any of the roles, may manage schemas. */
export function hasSchemaManagementAccess(role?: string | readonly string[] | null) {
  if (role == null) return false;
  const roles = typeof role === 'string' ? [role] : role;
  return roles.some((item) => AUTHORIZED_ROLES.has(item));
}

export function SchemaManagementGuard() {
  const user = useAppSelector((state) => state.auth.user);

  if (!user || !hasPermission(user, 'Schema.Read')) {
    return <UnauthorizedPage />;
  }

  return <Outlet />;
}
