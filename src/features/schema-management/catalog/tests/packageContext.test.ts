import { describe, expect, it } from 'vitest';
import { mapServerPackage } from '../../api/schemaPackageMapper';
import { getPackageFolderLabel, getSchemaDisplayName, getSourceLabel, getVersionLabel } from '../schemaDisplay';

const detail = {
  summary: { id: 'pkg-a7140bd5c7b94984b9530dfb80212883', documentType: 'Identity', schemaName: 'Flag Doc12', packagePath: 'packages/pkg-a7140bd5c7b94984b9530dfb80212883', source: 'TenantDefined', status: 'Disabled', packageVersion: '1.0.0', schemaVersion: '1.0', canEdit: true, allowedActions: ['Edit'] },
  modifiedDate: '2026-11-06T05:08:20Z',
  schema: { fields: [] },
} as never;

describe('package context for the editor header', () => {
  it('maps the nested detail response (summary.*)', () => {
    const pkg = mapServerPackage(detail);
    expect(pkg.packageId).toBe('pkg-a7140bd5c7b94984b9530dfb80212883');
    expect(getSchemaDisplayName(pkg)).toBe('Flag Doc12');
    expect(getSourceLabel(pkg.source)).toBe('Custom');
    expect(getVersionLabel(pkg)).toBe('v1.0');
    expect(pkg.schema).toEqual({ fields: [] });
  });
  it('derives a folder label from the name, never the raw id or path', () => {
    expect(getPackageFolderLabel({ packageName: 'x', schemaName: 'Flag Doc12', documentType: 'Identity' })).toBe('flag-doc12');
    expect(getPackageFolderLabel({ packageName: 'Bank Statement', schemaName: 'packages/system.bank-statements', documentType: '' })).toBe('bank-statement');
    expect(getPackageFolderLabel({ packageName: '', schemaName: '', documentType: '' })).toBe('untitled-schema');
  });
  it('falls back instead of rendering blanks', () => {
    expect(getVersionLabel({ schemaVersion: '', packageVersion: '1.0.0' })).toBe('v1.0.0');
    expect(getVersionLabel({ schemaVersion: '', packageVersion: '' })).toBe('Latest');
    expect(getSourceLabel('')).toBe('Unknown');
    expect(getSchemaDisplayName({ packageName: '', schemaName: '', documentType: '' })).toBe('Untitled Schema');
  });

  it('maps the server artifact names: mappings, documentation and tests', () => {
    const pkg = mapServerPackage({ summary: { id: 'p', documentType: 'X', schemaName: 'X', source: 'TenantDefined', status: 'Disabled', packageVersion: '1.0.0', schemaVersion: '1.0' }, mappings: [{ target: 'SAP' }], documentation: { businessDescription: 'd' }, tests: [{ sampleFileName: 'a.pdf' }], classifier: { keywords: [] } } as never);
    expect(pkg.mapping).toEqual([{ target: 'SAP' }]);
    expect(pkg.readme).toEqual({ businessDescription: 'd' });
    expect(pkg.testAssets).toEqual([{ sampleFileName: 'a.pdf' }]);
    expect(pkg.classifier).toEqual({ keywords: [] });
  });

  it('maps the business details: description, category and business area', () => {
    const pkg = mapServerPackage({ summary: { id: 'p', documentType: 'Invoice', schemaName: 'Invoice Processing', source: 'TenantDefined', status: 'Disabled', packageVersion: '1.0.0', schemaVersion: '1.0', description: 'AP invoices', category: 'Invoice', businessArea: 'Finance' } } as never);
    expect(pkg.description).toBe('AP invoices');
    expect(pkg.category).toBe('Invoice');
    expect(pkg.businessArea).toBe('Finance');
  });
});
