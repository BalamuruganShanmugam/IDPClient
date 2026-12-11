import { schemaPackageEndpoints } from '../../api/schemaPackageEndpoints';
import { schemaRequest, SchemaApiError } from '../../api/schemaHttpClient';
import { mapServerPackage, type ServerSchemaPackage } from '../../api/schemaPackageMapper';
import type { CatalogQuery, SchemaCatalogResponse, SchemaPackageDto, SchemaPackageStatus } from '../models';

export async function listSchemaPackages(query: CatalogQuery): Promise<SchemaCatalogResponse> {
  const response = await schemaRequest<{ items: ServerSchemaPackage[]; totalCount: number }>(schemaPackageEndpoints.collection, {
    query: { search: query.search.trim(), source: query.source, status: query.status, page: query.page, pageSize: query.pageSize, sortBy: query.sortBy, sortDirection: query.sortDirection, includeArchived: query.includeArchived ? 'true' : undefined },
  });
  if (!response || !Array.isArray(response.items)) throw new SchemaApiError(200, 'The server returned an unexpected schema package list.');
  return { items: response.items.map(mapServerPackage), totalCount: response.totalCount };
}

export async function getSchemaPackage(packageId: string): Promise<SchemaPackageDto | null> {
  try {
    return mapServerPackage(await schemaRequest<ServerSchemaPackage>(schemaPackageEndpoints.detail(packageId)));
  } catch (error) {
    if (error instanceof SchemaApiError && error.status === 404) return null;
    throw error;
  }
}

export function enableSchemaPackage(packageId: string): Promise<{ packageId: string; status: SchemaPackageStatus }> {
  return schemaRequest(schemaPackageEndpoints.enable(packageId), { method: 'POST' });
}

export function disableSchemaPackage(packageId: string): Promise<{ packageId: string; status: SchemaPackageStatus }> {
  return schemaRequest(schemaPackageEndpoints.disable(packageId), { method: 'POST' });
}

export function setSchemaPackageEnabled(packageId: string, enabled: boolean): Promise<{ packageId: string; status: SchemaPackageStatus }> {
  return enabled ? enableSchemaPackage(packageId) : disableSchemaPackage(packageId);
}

// The server never removes a package. DELETE archives it and records who, when and why.
/** Deletes (archives) a package. The delete dialog asks for no reason; the server keeps it optional for other callers. */
export function archiveSchemaPackage(packageId: string, reason?: string): Promise<{ packageId: string; status: SchemaPackageStatus }> {
  const trimmed = reason?.trim();
  return schemaRequest(schemaPackageEndpoints.detail(packageId), { method: 'DELETE', ...(trimmed ? { query: { reason: trimmed } } : {}) });
}

export function restoreSchemaPackage(packageId: string): Promise<{ packageId: string; status: SchemaPackageStatus }> {
  return schemaRequest(schemaPackageEndpoints.restore(packageId), { method: 'POST' });
}

/** Documents that use a package's schema now; shown before it is disabled or deleted. */
export type PackageUsage = { schemaName: string; underReview: number; openNow: number; processing: number; replacedBy?: string | null };

export async function getPackageUsage(packageId: string): Promise<PackageUsage | null> {
  try {
    return await schemaRequest<PackageUsage>(schemaPackageEndpoints.usage(packageId));
  } catch (error) {
    if (error instanceof SchemaApiError && error.status === 404) return null;
    throw error;
  }
}

export function hasUsage(usage: PackageUsage | null | undefined): usage is PackageUsage {
  return Boolean(usage && (usage.underReview > 0 || usage.processing > 0));
}
