// S-004R role -> permission mapping (RuntimeAuthorizationVerification remediation).
// The server spec v2.0 owns permission strings; roles are the coarse client surface.
// Explicit user.permissions (auth) ALWAYS wins and is the only source for server sessions; the role
// mapping is used only for offline mock/demo users, which carry no permissions list.

import type { MockUser } from '@/store/authSlice';

/** Reviewer: works reviews, no assignment/force-unlock. */
const REVIEWER = ['Review.Read', 'Review.Work'];

/** Manager: reviewer + assignment + manager override + force unlock + audit. */
const MANAGER = [...REVIEWER, 'Review.Assign', 'Review.Manage', 'Review.ForceUnlock', 'Review.Audit.Read', 'Review.Override'];

const SCHEMA = ['Schema.Read', 'Schema.Manage'];
const INTEGRATIONS = ['Integrations.Read', 'Integrations.Manage'];
const DOCUMENTS = ['Documents.Upload', 'Documents.Classify'];

/** Tenant Administrator: everything (mirrors the server RolePermissionMap). */
const TENANT_ADMIN = [...MANAGER, ...SCHEMA, ...INTEGRATIONS, ...DOCUMENTS, 'Admin.Users.Manage', 'Admin.Audit.Read', 'Admin.Ai.Manage', 'Analytics.Read'];

/**
 * Mock-only mapping (offline demo users without a permissions list). The five server roles mirror the server
 * RolePermissionMap; Administrator/Manager/Reviewer are legacy demo names. Unknown/absent role -> [] (deny by default).
 */
const ROLE_PERMISSIONS: Record<string, string[]> = {
  TenantAdmin: TENANT_ADMIN,
  SchemaDesigner: [...SCHEMA, ...INTEGRATIONS, 'Analytics.Read'],
  DocumentProcessor: [...DOCUMENTS],
  ManualReviewOperator: [...REVIEWER],
  ProcessingSupervisor: [...REVIEWER, 'Review.Assign', 'Review.Audit.Read', 'Analytics.Read', 'Documents.Classify'],
  Administrator: TENANT_ADMIN,
  Manager: MANAGER,
  Reviewer: REVIEWER,
};

export function rolePermissions(role: string | undefined): string[] {
  if (!role) return [];
  return ROLE_PERMISSIONS[role] ?? [];
}

/** Effective permissions: the explicit list when present (server sessions); otherwise the mock role mapping. */
export function effectivePermissions(user: Pick<MockUser, 'role' | 'roles' | 'permissions'> | null): string[] {
  if (!user) return [];
  if (Array.isArray(user.permissions)) return user.permissions;
  const roles = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
  return Array.from(new Set(roles.flatMap((role) => rolePermissions(role))));
}