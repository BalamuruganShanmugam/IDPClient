import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { duplicateSchemaPackage } from '../api/duplicatePackageApi';
import { schemaCatalogMockPackages } from '../mocks/schemaCatalogMocks';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

describe('duplicateSchemaPackage', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('posts the new name to the duplicate endpoint and returns the tenant defined copy', async () => {
    const sourcePackage = schemaCatalogMockPackages[0];
    const response = await duplicateSchemaPackage({ sourcePackage, packageName: 'Invoice Processing Copy' });
    expect(server.callsTo('POST', /\/invoice-processing\/duplicate$/)[0].body).toEqual({ packageName: 'Invoice Processing Copy' });
    expect(response.packageId).toBe('invoice-processing-copy');
    expect(response.packageSource).toBe('Tenant Defined');
    expect(response.sourcePackage.packageId).toBe('invoice-processing');
  });
});
