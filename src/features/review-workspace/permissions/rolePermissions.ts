// S-004R role -> permission mapping (RuntimeAuthorizationVerification remediation).
// The server spec v2.0 owns permission strings; roles are the coarse client surface.
// Explicit user.permissions (auth) ALWAYS wins; role mapping is the fallback for users
// authenticated without a permissions claim (mock/demo login path).

import type { MockUser } from '@/store/authSlice';

/** Reviewer: works reviews, no assignment/force-unlock. */
const REVIEWER = ['Review.Read', 'Review.Work'];

/** Manager: reviewer + assignment + manager override + force unlock + audit. */
const MANAGER = [...REVIEWER, 'Review.Assign', 'Review.Manage', 'Review.ForceUnlock', 'Review.Audit.Read'];

/**
 * Tenant Administrator (§1 roles): full platform administration incl. all review
 * capabilities — queue, workspace, approve, reject, assignment, audit, force unlock.
 */
const TENANT_ADMIN = [...MANAGER];

/** Coarse mapping. Unknown/absent role -> [] (deny by default). */
const ROLE_PERMISSIONS: Record<string, string[]> = {
  TenantAdmin: TENANT_ADMIN,
  Administrator: TENANT_ADMIN,
  Manager: MANAGER,
  Reviewer: REVIEWER,
};

export function rolePermissions(role: string | undefined): string[] {
  if (!role) return [];
  return ROLE_PERMISSIONS[role] ?? [];
}

/** Effective permissions: explicit auth permissions win; role mapping is the fallback. */
export function effectivePermissions(user: Pick<MockUser, 'role' | 'permissions'> | null): string[] {
  if (!user) return [];
  if (Array.isArray(user.permissions)) return user.permissions;
  return rolePermissions(user.role);
}