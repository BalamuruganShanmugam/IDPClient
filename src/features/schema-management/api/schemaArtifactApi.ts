import { schemaPackageEndpoints } from './schemaPackageEndpoints';
import { notifyDocumentRepositoryChanged } from '@/services/document.service';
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

/** What a schema save did across the application; null counts when the server did not say (no field changed, or headers not readable). */
export type SaveOutcome = { destinationsUpdated: number | null; documentsReprocessing: number | null };

const withNotRenamed = (path: string, notRenamed: string[] = []) =>
  notRenamed.length ? `${path}?${notRenamed.map((p) => `notRenamed=${encodeURIComponent(p)}`).join('&')}` : path;

/**
 * Saves one artifact. For the schema, `notRenamed` lists old field paths the person marked as removed rather than renamed; when fields
 * changed, the server also updates destination field mappings and sends documents under review back for processing.
 */
export async function saveArtifact(packageId: string, kind: ArtifactKind, content: unknown, etag: string | null, confirmBreakingChanges = false, notRenamed: string[] = []): Promise<SaveOutcome> {
  const { headers } = await schemaRequestWithMeta<unknown>(withNotRenamed(schemaPackageEndpoints.artifact(packageId, kind), kind === 'schema' ? notRenamed : []), {
    method: 'PUT',
    body: kind === 'validation' ? toServerRules(content) : kind === 'schema' ? schemaToServer(content) : kind === 'mapping' ? mappingToServer(content) : content,
    headers: { ...(etag ? { 'If-Match': etag } : {}), ...(confirmBreakingChanges ? { 'X-Confirm-Breaking-Changes': 'true' } : {}) },
  });
  const count = (name: string) => { const v = headers?.get(name); return v == null || v === '' ? null : Number(v); };
  const outcome = { destinationsUpdated: count('X-Destinations-Updated'), documentsReprocessing: count('X-Documents-Reprocessing') };
  // Documents sent back for processing: every status view follows them without a reload.
  if ((outcome.documentsReprocessing ?? 0) > 0) notifyDocumentRepositoryChanged();
  return outcome;
}

/** SettingsChanged: aliases, confidence threshold, required or display name. RuleChanged: a business rule added, removed or edited (path is its id). */
export type SchemaFieldChange = {
  kind: 'Added' | 'Removed' | 'Renamed' | 'TypeChanged' | 'SettingsChanged' | 'RuleChanged';
  path: string; newPath?: string | null; oldType?: string | null; newType?: string | null; detail?: string | null; text: string;
};
export type DestinationImpact = { id: string; name: string; type: string; enabled: boolean; notes: string[] };
export type SchemaChangeImpact = {
  schemaName: string;
  changes: SchemaFieldChange[];
  destinations: DestinationImpact[];
  documents: { underReview: number; withSavedEdits: number; openNow: number };
  reprocesses: boolean;
  /** Renamed fields are renamed in business rules; rules using a removed field are removed. */
  rules?: string[] | null;
};

/** What saving this schema would change, without saving it. */
export async function previewSchemaChange(packageId: string, content: unknown, notRenamed: string[] = []): Promise<SchemaChangeImpact> {
  const { data } = await schemaRequestWithMeta<SchemaChangeImpact>(withNotRenamed(schemaPackageEndpoints.schemaImpact(packageId), notRenamed), {
    method: 'POST',
    body: schemaToServer(content),
  });
  return data;
}

/** A document being processed again; reason is "Schema changed", "Reprocessed manually" or "Re-extracted manually". */
export type ReprocessingDocument = { documentId: string; fileName: string; schemaName?: string | null; status: string; stage: string; progress: number; queuedAt: string; reason?: string | null };

/** Documents a schema change sent back for processing that have not finished yet. */
export async function getReprocessing(schemaName?: string): Promise<ReprocessingDocument[]> {
  const { data } = await schemaRequestWithMeta<ReprocessingDocument[]>(schemaPackageEndpoints.reprocessing, { query: schemaName ? { schemaName } : {} });
  return Array.isArray(data) ? data : [];
}
