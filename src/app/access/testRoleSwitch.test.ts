import { describe, expect, it } from 'vitest';
import { canAccess } from './roleAccess';
import { TEST_ROLE_PERMISSIONS, withTestRole } from './testRoleSwitch';
import type { MockUser } from '@/store/authSlice';

const admin: MockUser = {
  userId: 'u', userName: 'John', email: 'john@bold-idp.local', role: 'TenantAdmin', roles: ['TenantAdmin'],
  permissions: TEST_ROLE_PERMISSIONS.TenantAdmin.slice(), tenantId: 't', tenantName: 'T',
};

describe('test role switch', () => {
  it('gives the user only the chosen role and the permissions the server grants it', () => {
    const user = withTestRole(admin, 'ManualReviewOperator');
    expect(user.role).toBe('ManualReviewOperator');
    expect(user.roles).toEqual(['ManualReviewOperator']);
    expect(user.permissions).toEqual(['Review.Read', 'Review.Work']);
    expect(canAccess(user, 'adminUsers')).toBe(false);
    expect(canAccess(user, 'review')).toBe(true);
  });

  it('mirrors the server role-permission map', () => {
    expect(TEST_ROLE_PERMISSIONS.SchemaDesigner).toEqual(['Schema.Read', 'Schema.Manage', 'Integrations.Read', 'Integrations.Manage', 'Analytics.Read']);
    expect(TEST_ROLE_PERMISSIONS.DocumentProcessor).toEqual(['Documents.Upload', 'Documents.Classify']);
    expect(TEST_ROLE_PERMISSIONS.ProcessingSupervisor).toEqual(['Review.Read', 'Review.Work', 'Review.Assign', 'Review.Audit.Read', 'Analytics.Read', 'Documents.Classify']);
  });

  it('keeps the original signed-in roles so the switch can return to them', () => {
    const switched = withTestRole(admin, 'SchemaDesigner');
    expect(switched.testRoleOriginal?.roles).toEqual(['TenantAdmin']);
    const back = withTestRole(switched, 'TenantAdmin');
    expect(back.testRoleOriginal?.roles).toEqual(['TenantAdmin']);
  });
});
