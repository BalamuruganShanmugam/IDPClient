// What each signed-in user may see. The server enforces every rule again on its API; these checks only decide which
// menu items, pages and buttons appear. Permission strings come from the server at sign-in (user.permissions).
import { effectivePermissions } from '@/features/review-workspace/permissions/rolePermissions';
import type { MockUser } from '@/store/authSlice';

export type AccessUser = Pick<MockUser, 'role' | 'roles' | 'permissions'>;

export type AppSection =
  | 'documents'
  | 'review'
  | 'integrations'
  | 'monitor'
  | 'analytics'
  | 'admin'
  | 'adminUsers'
  | 'adminAudit'
  | 'adminSchemas';

export const ROLE_LABELS: Record<string, string> = {
  TenantAdmin: 'Tenant Administrator',
  SchemaDesigner: 'Schema Designer',
  DocumentProcessor: 'Document Processor',
  ManualReviewOperator: 'Manual Review Operator',
  ProcessingSupervisor: 'Processing Supervisor',
};

/** Display order of the five roles (matches the server). */
export const ROLE_ORDER = ['TenantAdmin', 'SchemaDesigner', 'DocumentProcessor', 'ManualReviewOperator', 'ProcessingSupervisor'] as const;

/** Roles that can be limited to selected schemas. Tenant Administrator and Schema Designer always cover all schemas. */
export const SCHEMA_SCOPED_ROLES = new Set(['DocumentProcessor', 'ManualReviewOperator', 'ProcessingSupervisor']);

/** Order of privilege, highest first. Matches the server's primary-role priority (UserRoles.Priority). */
const PRIVILEGE_ORDER = ['TenantAdmin', 'ProcessingSupervisor', 'SchemaDesigner', 'ManualReviewOperator', 'DocumentProcessor'];

/** The user's highest-privilege role, shown in the profile. Access still comes from all roles. */
export function highestRole(user: AccessUser | null | undefined): string {
  const roles = rolesOf(user);
  return PRIVILEGE_ORDER.find((role) => roles.includes(role)) ?? roles[0] ?? '';
}

export function roleLabel(role: string | undefined | null) {
  return role ? ROLE_LABELS[role] ?? role : '';
}

/** All roles of the user: the server list when present, otherwise the single (mock) role. */
export function rolesOf(user: AccessUser | null | undefined): string[] {
  if (!user) return [];
  if (Array.isArray(user.roles) && user.roles.length > 0) return user.roles;
  return user.role ? [user.role] : [];
}

function hasAnyRole(user: AccessUser, roles: string[]) {
  return rolesOf(user).some((role) => roles.includes(role));
}

/** Permission check. Users from the server carry an explicit list; mock users fall back to their role. */
function hasPermission(user: AccessUser, permission: string) {
  if (Array.isArray(user.permissions)) return user.permissions.includes(permission);
  if (permission.startsWith('Admin.')) return hasAnyRole(user, ['TenantAdmin']);
  return effectivePermissions(user).includes(permission);
}

/**
 * Whether the user may open a section. A missing user (only possible outside the signed-in shell, e.g. isolated
 * component tests) sees everything, because the shell itself is behind ProtectedRoute.
 */
export function canAccess(user: AccessUser | null | undefined, section: AppSection): boolean {
  if (!user) return true;
  switch (section) {
    case 'documents':
      return true;
    case 'review':
      return hasPermission(user, 'Review.Read');
    case 'integrations':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner']);
    case 'monitor':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner', 'DocumentProcessor', 'ProcessingSupervisor']);
    case 'analytics':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner', 'ProcessingSupervisor']);
    case 'adminUsers':
      return hasPermission(user, 'Admin.Users.Manage');
    case 'adminAudit':
      return hasPermission(user, 'Admin.Audit.Read');
    case 'adminSchemas':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner']);
    case 'admin':
      return canAccess(user, 'adminUsers') || canAccess(user, 'adminAudit') || canAccess(user, 'adminSchemas');
    default:
      return false;
  }
}
