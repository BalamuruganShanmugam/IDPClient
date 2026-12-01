import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { archiveSchemaPackage, getSchemaPackage, listSchemaPackages, setSchemaPackageEnabled } from '../api/schemaCatalogApi';
import { duplicateSchemaPackage } from '../api/duplicatePackageApi';
import { exportSchemaPackage } from '../api/exportPackageApi';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

const query = { search: '', source: 'All' as const, status: 'All' as const, page: 1, pageSize: 10 };

describe('schema package Web API client', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('lists packages with the search term sent as a query parameter', async () => {
    const result = await listSchemaPackages({ ...query, search: 'invoice' });
    expect(result.items.map((item) => item.packageId)).toEqual(['invoice-processing']);
    expect(server.calls[0].query.get('search')).toBe('invoice');
    expect(server.calls[0].query.has('source')).toBe(false);
  });

  it('returns null when the package does not exist', async () => {
    expect(await getSchemaPackage('missing')).toBeNull();
    expect((await getSchemaPackage('tax-processing'))?.packageId).toBe('tax-processing');
  });

  it('surfaces the server reason when a lifecycle change is forbidden', async () => {
    await expect(setSchemaPackageEnabled('receipt-processing', true)).rejects.toThrow('Lifecycle changes are not permitted for this package.');
  });

  it('archives, duplicates and exports through the server', async () => {
    await expect(archiveSchemaPackage('receipt-processing', 'Retired')).rejects.toThrow('Archive is not permitted');
    await expect(archiveSchemaPackage('invoice-processing', 'Retired')).rejects.toThrow('Archive is not permitted');
    expect(await archiveSchemaPackage('purchase-orders', 'Retired')).toEqual({ packageId: 'purchase-orders', status: 'Archived' });
    const source = (await listSchemaPackages(query)).items.find((item) => item.packageId === 'identity-documents')!;
    const copy = await duplicateSchemaPackage({ sourcePackage: source, packageName: 'Copy' });
    expect(copy.workspaceRoute).toBe(`/admin/schemas/${source.packageId}-copy`);
    const exported = await exportSchemaPackage(source);
    expect(exported.download.downloadUrl).toContain(`${source.packageId}/export/download`);
    expect(exported.download.fileName).toBe('identity-documents-1.0.0.zip');
  });
});
