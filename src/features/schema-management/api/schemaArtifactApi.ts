import { schemaPackageEndpoints } from './schemaPackageEndpoints';
import { schemaRequestWithMeta } from './schemaHttpClient';
import { mapServerPackage, type ServerSchemaPackage } from './schemaPackageMapper';
import { toServerRules } from './validationRuleTranslator';
import { mappingToServer, schemaToServer } from './schemaContractTranslator';
import type { SchemaPackageDto } from '../catalog/models';

// Artifact kinds supported by the schema package API.
export type ArtifactKind = 'schema' | 'classifier' | 'validation' | 'mapping' | 'test-assets' | 'readme';

// `label` is the file name (used for save routing and messages); `display` is the business-friendly navigator name.
export const artifactFiles: Array<{ kind: ArtifactKind; label: string; display: string; node: string }> = [
  { kind: 'schema', label: 'schema.json', display: 'Schema', node: 'schema' },
  { kind: 'classifier', label: 'classifier.json', display: 'Classifier', node: 'classifier' },
  { kind: 'validation', label: 'validation', display: 'Validation', node: 'validation' },
  { kind: 'mapping', label: 'mappings', display: 'Export Mapping', node: 'mapping' },
];

/**
 * One schema field. `children` holds a table's columns or a group's fields (optional so older packages still load).
 */
export type SchemaFieldRecord = { name: string; type: string; required?: boolean; keywords?: string[]; hint?: string; confidenceThreshold?: number; children?: SchemaFieldRecord[]; [extra: string]: unknown };
export type SchemaArtifactContent = { fields: SchemaFieldRecord[]; [extra: string]: unknown };

export type PackageDetails = { package: SchemaPackageDto; etag: string | null };

export async function getPackageDetails(packageId: string): Promise<PackageDetails> {
  const { data, etag } = await schemaRequestWithMeta<ServerSchemaPackage>(schemaPackageEndpoints.detail(packageId));
  const mapped = mapServerPackage(data);
  // The ETag is the package version. Fall back to the version in the body when the header is not readable (CORS).
  return { package: mapped, etag: etag ?? (mapped.packageVersion ? `"${mapped.packageVersion}"` : null) };
}

/** Puts a built-in schema back to its shipped definition. The server refuses custom schemas. */
export async function resetPackage(packageId: string, confirmBreakingChanges = false): Promise<void> {
  await schemaRequestWithMeta<unknown>(schemaPackageEndpoints.reset(packageId), {
    method: 'POST',
    headers: confirmBreakingChanges ? { 'X-Confirm-Breaking-Changes': 'true' } : {},
  });
}

// Note: Individual artifact GET requests are no longer used as per Swagger contract.
// All artifact content is loaded from the single GET /schema-packages/{packageId} endpoint.
export async function getArtifact<T = unknown>(packageId: string, kind: ArtifactKind): Promise<{ content: T; etag: string | null }> {
  // This function is kept for backward compatibility but should not be called.
  // All artifact content should be obtained from the package DTO loaded via getPackageDetails.
  // NOTE: Individual artifact GET requests do not exist in the Swagger contract and should not be used.
  // Save operations (PUT) for individual artifacts are still supported per the Swagger contract.
  throw new Error(`Individual artifact GET requests are deprecated. Load ${kind} content from the package DTO instead.`);
}

export async function saveArtifact(packageId: string, kind: ArtifactKind, content: unknown, etag: string | null, confirmBreakingChanges = false): Promise<void> {
  await schemaRequestWithMeta<unknown>(schemaPackageEndpoints.artifact(packageId, kind), {
    method: 'PUT',
    body: kind === 'validation' ? toServerRules(content) : kind === 'schema' ? schemaToServer(content) : kind === 'mapping' ? mappingToServer(content) : content,
    headers: { ...(etag ? { 'If-Match': etag } : {}), ...(confirmBreakingChanges ? { 'X-Confirm-Breaking-Changes': 'true' } : {}) },
  });
}
