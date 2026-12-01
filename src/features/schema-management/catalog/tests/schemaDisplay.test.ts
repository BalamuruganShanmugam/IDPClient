import { describe, expect, it } from 'vitest';
import { getSchemaDisplayName, getSourceLabel, nextCopyName } from '../schemaDisplay';

describe('schemaDisplay', () => {
  it('shows the business name, never a package id or path', () => {
    expect(getSchemaDisplayName({ packageName: 'x', schemaName: 'Bank Statement', documentType: 'y' })).toBe('Bank Statement');
    expect(getSchemaDisplayName({ packageName: 'Bank Statement Copy (2)', schemaName: 'Bank Statement Copy (2)', documentType: 'Bank Statement' })).toBe('Bank Statement Copy (2)');
    expect(getSchemaDisplayName({ packageName: 'pkg-6397ef9fef504a4097d6884183ab5ecc', schemaName: 'packages/pkg-6397ef9fef504a4097d6884183ab5ecc', documentType: 'Bank Statement' })).toBe('Bank Statement');
    expect(getSchemaDisplayName({ packageName: 'pkg-6397ef9fef504a4097d6884183ab5ecc', schemaName: '', documentType: 'Bank Statement' })).toBe('Bank Statement');
  });
  it('maps source labels', () => {
    expect(getSourceLabel('Tenant Defined')).toBe('Custom');
    expect(getSourceLabel('TenantDefined')).toBe('Custom');
    expect(getSourceLabel('Prebuilt')).toBe('Prebuilt');
    expect(getSourceLabel('System')).toBe('Prebuilt');
  });
  it('numbers copies', () => {
    expect(nextCopyName('Bank Statement', ['Bank Statement'])).toBe('Bank Statement Copy');
    expect(nextCopyName('Bank Statement', ['Bank Statement', 'Bank Statement Copy'])).toBe('Bank Statement Copy (2)');
    expect(nextCopyName('Bank Statement Copy', ['Bank Statement Copy', 'Bank Statement Copy (2)'])).toBe('Bank Statement Copy (3)');
  });
});
