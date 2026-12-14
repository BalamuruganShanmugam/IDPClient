import { describe, expect, it } from 'vitest';
import { canAccess, highestRole, roleLabel, rolesOf, type AccessUser, type AppSection } from './roleAccess';

// Mirrors the server RolePermissionMap.
const PERMS: Record<string, string[]> = {
  TenantAdmin: ['Admin.Ai.Manage', 'Admin.Audit.Read', 'Admin.Users.Manage', 'Analytics.Read', 'Documents.Classify', 'Documents.Upload', 'Integrations.Manage', 'Integrations.Read', 'Review.Assign', 'Review.Audit.Read', 'Review.ForceUnlock', 'Review.Manage', 'Review.Read', 'Review.Work', 'Schema.Manage', 'Schema.Read'],
  SchemaDesigner: ['Analytics.Read', 'Integrations.Manage', 'Integrations.Read', 'Schema.Manage', 'Schema.Read'],
  DocumentProcessor: ['Documents.Classify', 'Documents.Upload'],
  ManualReviewOperator: ['Review.Read', 'Review.Work'],
  ProcessingSupervisor: ['Analytics.Read', 'Documents.Classify', 'Review.Assign', 'Review.Audit.Read', 'Review.Read', 'Review.Work'],
};
const user = (...roles: string[]): AccessUser => ({ role: roles[0], roles, permissions: Array.from(new Set(roles.flatMap((r) => PERMS[r]))) });
const sections: AppSection[] = ['documents', 'review', 'integrations', 'monitor', 'analytics', 'admin', 'adminUsers', 'adminAudit', 'adminAi', 'adminSchemas', 'upload', 'classification', 'processing'];
const visible = (u: AccessUser) => sections.filter((s) => canAccess(u, s));

describe('role access', () => {
  it('Tenant Administrator sees everything', () => {
    expect(visible(user('TenantAdmin'))).toEqual(sections);
  });
  it('Schema Designer: documents, integrations, monitor, analytics, schemas', () => {
    expect(visible(user('SchemaDesigner'))).toEqual(['documents', 'integrations', 'monitor', 'analytics', 'admin', 'adminSchemas']);
  });
  it('Document Processor: documents, upload, classification and processing; no Monitor or Analytics', () => {
    expect(visible(user('DocumentProcessor'))).toEqual(['documents', 'upload', 'classification', 'processing']);
  });
  it('Manual Review Operator: documents and review only', () => {
    expect(visible(user('ManualReviewOperator'))).toEqual(['documents', 'review']);
  });
  it('Processing Supervisor: documents, review, monitor, analytics', () => {
    expect(visible(user('ProcessingSupervisor'))).toEqual(['documents', 'review', 'monitor', 'analytics', 'classification']);
  });
  it('Monitor and Analytics follow Analytics.Read only', () => {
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
  it('Manual Review Operator + Processing Supervisor: the union, each section once', () => {
    const union = visible(user('ManualReviewOperator', 'ProcessingSupervisor'));
    expect(union).toEqual(['documents', 'review', 'monitor', 'analytics', 'classification']);
    expect(new Set(union).size).toBe(union.length);
  });
  it('a server session uses only its permissions, never the role names', () => {
    expect(visible({ role: 'TenantAdmin', roles: ['TenantAdmin'], permissions: [] })).toEqual(['documents']);
    expect(canAccess({ role: 'SchemaDesigner', roles: ['SchemaDesigner'], permissions: ['Integrations.Read'] }, 'adminSchemas')).toBe(false);
    expect(canAccess({ role: 'Reviewer', permissions: [] }, 'review')).toBe(false);
  });
  it('a mock user without a permission list uses the mock role mapping', () => {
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
