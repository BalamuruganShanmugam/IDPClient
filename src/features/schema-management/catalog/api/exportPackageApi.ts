import { schemaPackageEndpoints } from '../../api/schemaPackageEndpoints';
import { schemaRequest } from '../../api/schemaHttpClient';
import type { PackageExportResponse, SchemaPackageDto } from '../models';

type ServerExport = { downloadUrl: string; fileName: string; contentLength: number };

export async function exportSchemaPackage(packageItem: SchemaPackageDto): Promise<PackageExportResponse> {
  const result = await schemaRequest<ServerExport>(schemaPackageEndpoints.export(packageItem.packageId));
  return {
    packageId: packageItem.packageId,
    packageName: packageItem.packageName,
    packageVersion: packageItem.packageVersion,
    schemaVersion: packageItem.schemaVersion,
    download: { fileName: result.fileName, downloadUrl: result.downloadUrl, size: result.contentLength },
    status: 'Ready',
    errors: [],
  };
}
