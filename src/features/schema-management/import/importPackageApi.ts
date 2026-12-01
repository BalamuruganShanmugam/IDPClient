import { schemaPackageEndpoints } from '../api/schemaPackageEndpoints';
import { schemaRequest } from '../api/schemaHttpClient';
import type { PackageImportResponse, PackageImportValidationResult } from '../catalog/models';

type ServerIssue = { code?: string; message?: string };
type ServerValidation = {
  errors?: ServerIssue[];
  warnings?: ServerIssue[];
  conflicts?: ServerIssue[];
  preview?: { packageVersion?: string; schemaVersion?: string; fieldCount?: number; mappingCount?: number };
};

const toIssues = (items?: ServerIssue[]) => (items ?? []).map((item) => ({ message: item.code ? `${item.code}: ${item.message ?? ''}`.trim() : (item.message ?? 'Unknown issue') }));

function uploadForm(file: File) {
  const form = new FormData();
  form.append('file', file, file.name);
  return form;
}

export type PackageImportPreview = PackageImportValidationResult & { packageVersion: string; schemaVersion: string };

/** Advisory check. The server imports nothing here; it reports coded errors, warnings, name conflicts and a preview. */
export async function validateSchemaPackageImport(file: File): Promise<PackageImportPreview> {
  const result = await schemaRequest<ServerValidation>(schemaPackageEndpoints.importValidate, { method: 'POST', body: uploadForm(file) });
  return {
    errors: toIssues(result.errors),
    warnings: toIssues(result.warnings),
    conflicts: toIssues(result.conflicts),
    fieldCount: result.preview?.fieldCount ?? 0,
    mappingCount: result.preview?.mappingCount ?? 0,
    packageVersion: result.preview?.packageVersion ?? '',
    schemaVersion: result.preview?.schemaVersion ?? '',
  };
}

/** The server validates again on import. The package arrives Imported and Disabled under a new id. */
export function importSchemaPackage(file: File): Promise<PackageImportResponse> {
  return schemaRequest<PackageImportResponse>(schemaPackageEndpoints.import, { method: 'POST', body: uploadForm(file) });
}
