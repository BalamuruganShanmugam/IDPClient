import { schemaPackageEndpoints } from '../../api/schemaPackageEndpoints';
import { schemaRequest } from '../../api/schemaHttpClient';
import type { CustomSchemaCreateRequest, CustomSchemaCreateResponse } from '../models';

// The server answers with the full package (`summary.id`, `schema`, ...), not with { packageId, workspaceRoute }.
// Normalise here so callers get one shape; a legacy-shaped response passes through unchanged.
type ServerCreateResponse = Partial<CustomSchemaCreateResponse> & { id?: string; summary?: { id?: string } };

export async function createSchemaPackage(request: CustomSchemaCreateRequest): Promise<CustomSchemaCreateResponse> {
  const raw = await schemaRequest<ServerCreateResponse>(schemaPackageEndpoints.collection, { method: 'POST', body: request });
  const packageId = raw.packageId ?? raw.summary?.id ?? raw.id ?? '';
  return {
    ...(raw as CustomSchemaCreateResponse),
    packageId,
    workspaceRoute: raw.workspaceRoute ?? (packageId ? `/admin/schemas/${encodeURIComponent(packageId)}` : ''),
    serverErrors: raw.serverErrors ?? [],
  };
}
