import { describe, expect, it } from 'vitest';
import { canAccess, highestRole, roleLabel, rolesOf, type AccessUser, type AppSection } from './roleAccess';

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
  it('Document Processor: documents and monitor (product decision 2026-11-30; no Analytics)', () => {
    expect(visible(user('DocumentProcessor'))).toEqual(['documents', 'monitor']);
  });
  it('Manual Review Operator: documents and review only', () => {
    expect(visible(user('ManualReviewOperator'))).toEqual(['documents', 'review']);
  });
  it('Processing Supervisor: documents, review, monitor, analytics', () => {
    expect(visible(user('ProcessingSupervisor'))).toEqual(['documents', 'review', 'monitor', 'analytics']);
  });
  it('Monitor: every role except Manual Review Operator; Analytics: Tenant Administrator, Schema Designer, Processing Supervisor', () => {
    for (const role of ['TenantAdmin', 'SchemaDesigner', 'ProcessingSupervisor']) {
      expect([canAccess(user(role), 'monitor'), canAccess(user(role), 'analytics')]).toEqual([true, true]);
    }
    expect([canAccess(user('DocumentProcessor'), 'monitor'), canAccess(user('DocumentProcessor'), 'analytics')]).toEqual([true, false]);
    expect([canAccess(user('ManualReviewOperator'), 'monitor'), canAccess(user('ManualReviewOperator'), 'analytics')]).toEqual([false, false]);
    expect(canAccess(user('DocumentProcessor', 'ManualReviewOperator'), 'monitor')).toBe(true);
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
  it('highest role follows the privilege order', () => {
    expect(highestRole(user('ManualReviewOperator', 'SchemaDesigner', 'TenantAdmin'))).toBe('TenantAdmin');
    expect(highestRole(user('DocumentProcessor', 'ProcessingSupervisor'))).toBe('ProcessingSupervisor');
    expect(highestRole(user('DocumentProcessor', 'ManualReviewOperator'))).toBe('ManualReviewOperator');
    expect(highestRole({ role: 'Reviewer' })).toBe('Reviewer');
    expect(highestRole(null)).toBe('');
  });
});
