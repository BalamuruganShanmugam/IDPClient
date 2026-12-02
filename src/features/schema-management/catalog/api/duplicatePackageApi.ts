import { schemaPackageEndpoints } from '../../api/schemaPackageEndpoints';
import { schemaRequest } from '../../api/schemaHttpClient';
import type { PackageDuplicateRequest, PackageDuplicateResponse } from '../models';

export async function duplicateSchemaPackage(request: PackageDuplicateRequest): Promise<PackageDuplicateResponse> {
  const raw = await schemaRequest<Omit<PackageDuplicateResponse, 'sourcePackage'> & { id?: string; summary?: { id?: string } }>(schemaPackageEndpoints.duplicate(request.sourcePackage.packageId), {
    method: 'POST',
    // The server reads `schemaName` and `description` (DuplicatePackageRequest). Any other key is ignored.
    body: request.description ? { schemaName: request.packageName, description: request.description } : { schemaName: request.packageName },
  });
  const packageId = raw.packageId ?? raw.summary?.id ?? raw.id ?? '';
  const created = { ...raw, packageId, workspaceRoute: raw.workspaceRoute ?? (packageId ? `/admin/schemas/${encodeURIComponent(packageId)}` : '') };
  return { ...created, sourcePackage: request.sourcePackage };
}
