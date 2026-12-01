import { describe, expect, it } from 'vitest';
import { canAccess, roleLabel, rolesOf, type AccessUser, type AppSection } from './roleAccess';

const PERMS: Record<string, string[]> = {
  TenantAdmin: ['Admin.Audit.Read', 'Admin.Users.Manage', 'Review.Assign', 'Review.Audit.Read', 'Review.ForceUnlock', 'Review.Manage', 'Review.Read', 'Review.Work', 'Schema.Manage', 'Schema.Read'],
  SchemaDesigner: ['Schema.Manage', 'Schema.Read'],
  DocumentProcessor: [],
  ManualReviewOperator: ['Review.Read', 'Review.Work'],
  ProcessingSupervisor: ['Review.Assign', 'Review.Audit.Read', 'Review.Read', 'Review.Work'],
};
const user = (...roles: string[]): AccessUser => ({ role: roles[0], roles, permissions: Array.from(new Set(roles.flatMap((r) => PERMS[r]))) });
const sections: AppSection[] = ['documents', 'review', 'integrations', 'monitor', 'analytics', 'admin', 'adminUsers', 'adminAudit', 'adminSchemas'];
const visible = (u: AccessUser) => sections.filter((s) => canAccess(u, s));

describe('role access', () => {
  it('Tenant Administrator sees everything', () => {
    expect(visible(user('TenantAdmin'))).toEqual(sections);
  });
  it('Schema Designer: documents, integrations, monitor, analytics, schemas', () => {
    expect(visible(user('SchemaDesigner'))).toEqual(['documents', 'integrations', 'monitor', 'analytics', 'admin', 'adminSchemas']);
  });
  it('Document Processor: documents only (S-011: no Monitor or Analytics)', () => {
    expect(visible(user('DocumentProcessor'))).toEqual(['documents']);
  });
  it('Manual Review Operator: documents and review only', () => {
    expect(visible(user('ManualReviewOperator'))).toEqual(['documents', 'review']);
  });
  it('Processing Supervisor: documents, review, monitor, analytics', () => {
    expect(visible(user('ProcessingSupervisor'))).toEqual(['documents', 'review', 'monitor', 'analytics']);
  });
  it('S-011: Monitor and Analytics only for Tenant Administrator, Schema Designer and Processing Supervisor', () => {
    for (const role of ['TenantAdmin', 'SchemaDesigner', 'ProcessingSupervisor']) {
      expect([canAccess(user(role), 'monitor'), canAccess(user(role), 'analytics')]).toEqual([true, true]);
    }
    for (const role of ['DocumentProcessor', 'ManualReviewOperator']) {
      expect([canAccess(user(role), 'monitor'), canAccess(user(role), 'analytics')]).toEqual([false, false]);
    }
    expect(canAccess(user('DocumentProcessor', 'ManualReviewOperator'), 'monitor')).toBe(false);
  });
  it('several roles add up', () => {
    expect(visible(user('ManualReviewOperator', 'SchemaDesigner'))).toEqual(['documents', 'review', 'integrations', 'monitor', 'analytics', 'admin', 'adminSchemas']);
  });
  it('a mock user without a permission list falls back to the role', () => {
    expect(canAccess({ role: 'TenantAdmin' }, 'adminUsers')).toBe(true);
    expect(canAccess({ role: 'Reviewer' }, 'review')).toBe(true);
    expect(canAccess({ role: 'Reviewer' }, 'adminUsers')).toBe(false);
  });
  it('no user (outside the signed-in shell) sees everything', () => {
    expect(canAccess(null, 'admin')).toBe(true);
  });
  it('labels and role lists', () => {
    expect(roleLabel('ProcessingSupervisor')).toBe('Processing Supervisor');
    expect(rolesOf({ role: 'TenantAdmin' })).toEqual(['TenantAdmin']);
    expect(rolesOf({ role: 'X', roles: ['A', 'B'] })).toEqual(['A', 'B']);
  });
});
