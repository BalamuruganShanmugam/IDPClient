import { schemaPackageEndpoints } from '../api/schemaPackageEndpoints';
import { schemaRequest } from '../api/schemaHttpClient';
import type { PackageImportResponse, PackageImportValidationResult } from '../catalog/models';

type ServerIssue = { code?: string; message?: string; target?: string };
type ServerPreview = { documentType?: string; schemaName?: string; packageVersion?: string; schemaVersion?: string; fieldCount?: number; ruleCount?: number };
type ServerValidation = {
  isValid?: boolean;
  errors?: ServerIssue[];
  warnings?: ServerIssue[];
  conflicts?: Array<string | ServerIssue>;
  package?: ServerPreview | null;
};
type ServerSummary = { id?: string; schemaName?: string; documentType?: string; source?: string; status?: string; packageVersion?: string; schemaVersion?: string; fieldCount?: number };
type ServerImport = { package?: { summary?: ServerSummary; mappings?: unknown[] }; warnings?: ServerIssue[] };

// Messages are shown to the user. Schema.md: implementation file names (the server's `target`) and internal codes are left out.
const toIssues = (items?: ServerIssue[]) => (items ?? []).map((item) => ({ message: item.message?.trim() || 'Unknown issue' }));
const toConflicts = (items?: Array<string | ServerIssue>) => (items ?? []).map((item) => ({ message: typeof item === 'string' ? item : (item.message ?? 'Unknown conflict') }));

function uploadForm(file: File) {
  const form = new FormData();
  form.append('file', file, file.name);
  return form;
}

export type PackageImportPreview = PackageImportValidationResult & {
  isValid: boolean;
  schemaName: string;
  documentType: string;
  packageVersion: string;
  schemaVersion: string;
  ruleCount: number;
};

/** Advisory check. The server imports nothing here; it reports errors, warnings, name conflicts and what would be created. */
export async function validateSchemaPackageImport(file: File): Promise<PackageImportPreview> {
  const result = await schemaRequest<ServerValidation>(schemaPackageEndpoints.importValidate, { method: 'POST', body: uploadForm(file) });
  const preview = result.package ?? {};
  return {
    isValid: Boolean(result.isValid),
    errors: toIssues(result.errors),
    warnings: toIssues(result.warnings),
    conflicts: toConflicts(result.conflicts),
    schemaName: preview.schemaName ?? '',
    documentType: preview.documentType ?? '',
    fieldCount: preview.fieldCount ?? 0,
    ruleCount: preview.ruleCount ?? 0,
    mappingCount: 0,
    packageVersion: preview.packageVersion ?? '',
    schemaVersion: preview.schemaVersion ?? '',
  };
}

/** The server validates again and creates the schema under a new id with the Imported source. */
export async function importSchemaPackage(file: File): Promise<PackageImportResponse> {
  const result = await schemaRequest<ServerImport>(schemaPackageEndpoints.import, { method: 'POST', body: uploadForm(file) });
  const summary = result.package?.summary ?? {};
  const packageId = summary.id ?? '';
  return {
    packageId,
    packageName: summary.schemaName ?? '',
    packageSource: 'Imported',
    packageVersion: summary.packageVersion ?? '',
    schemaVersion: summary.schemaVersion ?? '',
    fileName: file.name,
    status: summary.status === 'Enabled' ? 'Enabled' : 'Disabled',
    workspaceRoute: packageId ? `/admin/schemas/${encodeURIComponent(packageId)}` : '',
    validation: { errors: [], warnings: toIssues(result.warnings), fieldCount: summary.fieldCount ?? 0, mappingCount: result.package?.mappings?.length ?? 0 },
  };
}
