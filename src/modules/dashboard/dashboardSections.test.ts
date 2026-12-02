import { describe, expect, it } from 'vitest';
import type { AccessUser } from '@/app/access/roleAccess';
import { dashboardSections, type DashboardSection } from './dashboardSections';

// Permissions the server sends at sign-in for each role (RolePermissionMap).
const PERMS: Record<string, string[]> = {
  TenantAdmin: ['Admin.Audit.Read', 'Admin.Users.Manage', 'Integrations.Manage', 'Integrations.Read', 'Review.Assign', 'Review.Audit.Read', 'Review.ForceUnlock', 'Review.Manage', 'Review.Read', 'Review.Work', 'Schema.Manage', 'Schema.Read'],
  SchemaDesigner: ['Integrations.Manage', 'Integrations.Read', 'Schema.Manage', 'Schema.Read'],
  DocumentProcessor: [],
  ManualReviewOperator: ['Review.Read', 'Review.Work'],
  ProcessingSupervisor: ['Review.Assign', 'Review.Audit.Read', 'Review.Read', 'Review.Work'],
};
const user = (...roles: string[]): AccessUser => ({ role: roles[0], roles, permissions: Array.from(new Set(roles.flatMap((r) => PERMS[r]))) });

const EXPECTED: Record<string, DashboardSection[]> = {
  TenantAdmin: ['kpis', 'upload', 'pipeline', 'attention', 'documentsPerDay', 'schemas'],
  SchemaDesigner: ['pipeline', 'schemas'],
  DocumentProcessor: ['kpis', 'upload', 'pipeline'],
  ManualReviewOperator: ['attention'],
  ProcessingSupervisor: ['kpis', 'pipeline', 'attention', 'documentsPerDay'],
};

describe('dashboardSections', () => {
  it.each(Object.entries(EXPECTED))('one role: %s', (role, sections) => {
    expect(dashboardSections(user(role))).toEqual(new Set(sections));
  });

  it('several roles: the sections of every role add up', () => {
    expect(dashboardSections(user('SchemaDesigner', 'ManualReviewOperator'))).toEqual(new Set(['pipeline', 'schemas', 'attention']));
    expect(dashboardSections(user('DocumentProcessor', 'ManualReviewOperator'))).toEqual(new Set(['kpis', 'upload', 'pipeline', 'attention']));
    expect(dashboardSections(user('DocumentProcessor', 'ProcessingSupervisor', 'SchemaDesigner'))).toEqual(new Set(['kpis', 'upload', 'pipeline', 'attention', 'documentsPerDay', 'schemas']));
  });

  it('the primary role alone does not limit a user with several roles', () => {
    // role is the server's primary role; roles is the full list. Sections come from the full list.
    expect(dashboardSections({ role: 'ManualReviewOperator', roles: ['ManualReviewOperator', 'DocumentProcessor'], permissions: PERMS.ManualReviewOperator })).toEqual(new Set(['kpis', 'upload', 'pipeline', 'attention']));
  });

  it('a review permission alone shows the attention list', () => {
    expect(dashboardSections({ role: 'Custom', roles: ['Custom'], permissions: ['Review.Read'] })).toEqual(new Set(['attention']));
  });

  it('no user (outside the signed-in shell) shows every existing section and no schemas card', () => {
    expect(dashboardSections(null)).toEqual(new Set(['kpis', 'upload', 'pipeline', 'attention', 'documentsPerDay']));
  });
});
