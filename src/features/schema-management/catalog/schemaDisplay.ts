import type { SchemaPackageDto } from './models';

// Internal identifiers (package ids, repository paths) must never reach the catalog grid.
const INTERNAL_ID = /(^pkg-[0-9a-f]{8,}$)|[\\/]|(^[0-9a-f]{32}$)/i;

function friendly(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed && !INTERNAL_ID.test(trimmed) ? trimmed : undefined;
}

/** Business-friendly schema name for the Package Name column (server-generated, so copies read "X Copy", "X Copy (2)"). Display only; ids and paths stay on the DTO. */
export function getSchemaDisplayName(row: Pick<SchemaPackageDto, 'packageName' | 'schemaName' | 'documentType'>): string {
  return friendly(row.schemaName) ?? friendly(row.packageName) ?? friendly(row.documentType) ?? 'Untitled Schema';
}

/** Ownership label for the Source column. Backend values are unchanged. */
export function getSourceLabel(source: string): string {
  const normalized = (source ?? '').replace(/\s+/g, '').toLowerCase();
  if (normalized === 'tenantdefined') return 'Custom';
  if (normalized === 'prebuilt' || normalized === 'system') return 'Prebuilt';
  return source || 'Unknown';
}

/** "Bank Statement" -> "Bank Statement Copy" -> "Bank Statement Copy (2)" ..., unique among existing names. */
export function nextCopyName(sourceName: string, existingNames: string[]): string {
  const base = sourceName.trim().replace(/\s+Copy(?:\s+\(\d+\))?$/i, '');
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));
  let candidate = `${base} Copy`;
  for (let n = 2; taken.has(candidate.toLowerCase()); n += 1) candidate = `${base} Copy (${n})`;
  return candidate;
}

/** Folder label for the file navigator, e.g. "Bank Statement" -> "bank-statement". Never a raw package id. Display only. */
export function getPackageFolderLabel(row: Pick<SchemaPackageDto, 'packageName' | 'schemaName' | 'documentType'>): string {
  const slug = getSchemaDisplayName(row).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug || 'package';
}

/** "v1.0" from the schema version, else the package version, else "Latest". */
export function getVersionLabel(row: Pick<SchemaPackageDto, 'schemaVersion' | 'packageVersion'>): string {
  const version = (row.schemaVersion || row.packageVersion || '').trim().replace(/^v/i, '');
  return version ? `v${version}` : 'Latest';
}
