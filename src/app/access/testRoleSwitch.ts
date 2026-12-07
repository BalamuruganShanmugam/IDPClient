// TEMPORARY (S-RBAC-DEMO): role switch for role-based testing. Remove with TestRoleSwitch.tsx when testing is complete.
// The switch changes only what this browser shows. The server keeps checking the real session, so an action the
// signed-in user may not do is still refused.
import type { MockUser } from '@/store/authSlice';
import { ROLE_ORDER } from './roleAccess';

export type TestRole = (typeof ROLE_ORDER)[number];

const SCHEMA = ['Schema.Read', 'Schema.Manage'];
const INTEGRATIONS = ['Integrations.Read', 'Integrations.Manage'];
const DOCUMENTS = ['Documents.Upload', 'Documents.Classify'];
const REVIEW_ALL = ['Review.Read', 'Review.Work', 'Review.Assign', 'Review.Manage', 'Review.ForceUnlock', 'Review.Audit.Read'];

/** Mirrors the server RolePermissionMap, so the client gates match a real session for that role. */
export const TEST_ROLE_PERMISSIONS: Record<TestRole, readonly string[]> = {
  TenantAdmin: [...REVIEW_ALL, ...SCHEMA, ...INTEGRATIONS, ...DOCUMENTS, 'Admin.Users.Manage', 'Admin.Audit.Read', 'Analytics.Read'],
  SchemaDesigner: [...SCHEMA, ...INTEGRATIONS, 'Analytics.Read'],
  DocumentProcessor: [...DOCUMENTS],
  ManualReviewOperator: ['Review.Read', 'Review.Work'],
  ProcessingSupervisor: ['Review.Read', 'Review.Work', 'Review.Assign', 'Review.Audit.Read', 'Analytics.Read', 'Documents.Classify'],
};

export function isTestRole(value: string): value is TestRole {
  return (ROLE_ORDER as readonly string[]).includes(value);
}

/** The signed-in roles, whether or not a test role is active. */
export function originalRoles(user: MockUser): NonNullable<MockUser['testRoleOriginal']> {
  return user.testRoleOriginal ?? { role: user.role, roles: user.roles, permissions: user.permissions, roleAssignments: user.roleAssignments };
}

/** The user as if they held only `role` (all schemas). The signed-in roles are kept for switching back. */
export function withTestRole(user: MockUser, role: TestRole): MockUser {
  return {
    ...user,
    role,
    roles: [role],
    permissions: [...TEST_ROLE_PERMISSIONS[role]],
    roleAssignments: [{ role, allSchemas: true, schemaIds: [] }],
    testRoleOriginal: originalRoles(user),
  };
}

/** Back to the signed-in roles and permissions. */
export function withoutTestRole(user: MockUser): MockUser {
  const { testRoleOriginal: _original, ...rest } = user;
  return { ...rest, ...originalRoles(user) };
}

/**
 * A fresh user from the server, keeping an active test role on screen. The signed-in roles behind it are refreshed, so
 * "Signed-in roles" in the switch still returns to what the server says now.
 */
export function keepTestRole(current: MockUser | null, fresh: MockUser): MockUser {
  const active = current?.testRoleOriginal && current.userId === fresh.userId ? current.role : null;
  return active && isTestRole(active) ? withTestRole(fresh, active) : fresh;
}
