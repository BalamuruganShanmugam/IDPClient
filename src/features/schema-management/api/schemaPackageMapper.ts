import { mappingFromServer, schemaFromServer } from './schemaContractTranslator';
import { fromServerRules } from './validationRuleTranslator';
import type { AllowedActionModel } from '../governance/packageGovernancePolicy';
import type { SchemaPackageDto } from '../catalog/models';

// Shape returned by GET /schema-packages and GET /schema-packages/{id}. Action names are capitalised words
// such as "View", "Export", "Duplicate" and "Disable"; there is no nested permissions object.
export type ServerSchemaPackage = {
  // Detail/create responses nest the metadata under `summary`; list items carry it at the top level.
  summary?: Omit<ServerSchemaPackage, 'summary'>;
  id?: string;
  packageId?: string;
  documentType: string;
  schemaName: string;
  packageName?: string;
  packagePath?: string;
  source: SchemaPackageDto['source'];
  status: SchemaPackageDto['status'];
  packageVersion: string;
  schemaVersion: string;
  fieldCount?: number;
  ruleCount?: number;
  description?: string;
  category?: string;
  businessArea?: string;
  canEdit?: boolean;
  allowedActions?: string[];
  updatedBy?: string;
  updatedDate?: string;
  modifiedDate?: string;
  createdDate?: string;
  permissions?: { canEdit: boolean; allowedActions: string[] };
  // Artifact content included in the package response
  schema?: Record<string, unknown>;
  classifier?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  mapping?: Record<string, unknown>;
  readme?: string;
  testAssets?: Record<string, unknown>;
  // The server's own artifact names. `documentation` is the README, `tests` the test assets.
  mappings?: unknown;
  documentation?: unknown;
  tests?: unknown;
  validationRules?: unknown;
};

/** Lower-cases server action names so the governance policy compares one spelling. "Archive" also satisfies the delete check. */
export function normalizeAllowedActions(actions: string[] = []): AllowedActionModel[] {
  const lowered = actions.map((action) => action.toLowerCase());
  if (lowered.includes('archive') && !lowered.includes('delete')) lowered.push('delete');
  return lowered as AllowedActionModel[];
}

export function mapServerPackage(raw: ServerSchemaPackage): SchemaPackageDto {
  const { summary, ...outer } = raw;
  const item: Omit<ServerSchemaPackage, 'summary'> = { ...outer, ...(summary ?? {}) };
  const canEdit = item.permissions?.canEdit ?? item.canEdit ?? false;
  const allowedActions = normalizeAllowedActions(item.permissions?.allowedActions ?? item.allowedActions);
  return {
    packageId: item.packageId ?? item.id ?? '',
    packageName: item.packageName ?? item.schemaName,
    documentType: item.documentType,
    schemaName: item.schemaName,
    schemaVersion: item.schemaVersion,
    packageVersion: item.packageVersion,
    source: item.source,
    status: item.status,
    updatedBy: item.updatedBy ?? '',
    updatedDate: item.updatedDate ?? item.modifiedDate ?? '',
    createdDate: item.createdDate ?? '',
    packagePath: item.packagePath,
    fieldCount: item.fieldCount,
    ruleCount: item.ruleCount,
    description: item.description ?? '',
    category: item.category ?? '',
    businessArea: item.businessArea ?? '',
    permissions: { canEdit, allowedActions },
    // Include artifact content
    schema: schemaFromServer(item.schema),
    classifier: item.classifier,
    validation: fromServerRules(item.validation ?? item.validationRules) as Record<string, unknown> | undefined,
    mapping: (item.mapping ?? item.mappings) && !Array.isArray(item.mapping ?? item.mappings) ? mappingFromServer((item.mapping ?? item.mappings) as Record<string, unknown>) : item.mapping ?? item.mappings,
    readme: (item.readme ?? item.documentation) as string | undefined,
    testAssets: item.testAssets ?? item.tests,
  };
}
