import type { PackagePermissionResponse } from '../governance/packageGovernancePolicy';

export type SchemaPackageSource = 'System' | 'Imported' | 'Tenant Defined';
export type SchemaPackageStatus = 'Enabled' | 'Disabled' | 'Archived';

export type SchemaPackageDto = {
  packageId: string;
  packageName: string;
  documentType: string;
  schemaName: string;
  schemaVersion: string;
  packageVersion: string;
  source: SchemaPackageSource;
  status: SchemaPackageStatus;
  updatedBy: string;
  updatedDate: string;
  createdDate: string;
  packagePath?: string;
  fieldCount?: number;
  ruleCount?: number;
  description?: string;
  category?: string;
  businessArea?: string;
  permissions: PackagePermissionResponse;
  // Artifact content included in the package DTO
  schema?: unknown;
  classifier?: unknown;
  validation?: unknown;
  mapping?: unknown;
  readme?: string;
  testAssets?: unknown;
};

export type CatalogQuery = {
  search: string;
  source: 'All' | SchemaPackageSource;
  status: 'All' | SchemaPackageStatus;
  page: number;
  pageSize: number;
  sortBy?: keyof SchemaPackageDto;
  sortDirection?: 'asc' | 'desc';
  includeArchived?: boolean;
};

export type CatalogFilter = Pick<CatalogQuery, 'search' | 'source' | 'status'>;

export type SchemaCatalogResponse = {
  items: SchemaPackageDto[];
  totalCount: number;
};

export type SchemaTemplateModel = { id: string; name: string; description: string };
export type SchemaSystemTypeModel = { id: string; name: string };
export type SchemaPreviewModel = { schemaName: string; packageDisplayName: string; description: string; systemType: string; template: string; source: SchemaPackageSource };
export type SchemaValidationError = { fieldName?: string; message: string };
export type CustomSchemaValidationError = SchemaValidationError;
export type CustomDocumentTypeModel = { name: string; description: string };
export type TenantDefinedPackageModel = { source: 'Tenant Defined' };
export type CustomSchemaCreateRequest = { packageName: string; documentCategory: string; businessArea: string; tags: string[]; documentType: string; documentTypeDescription: string; packageDisplayName: string; description: string; systemType: string; template: string; source: TenantDefinedPackageModel['source'] };
export type CustomSchemaCreateResponse = { packageId: string; workspaceRoute: string; enabledState: 'Enabled'; preview: SchemaPreviewModel; serverErrors: CustomSchemaValidationError[] };
export type SchemaCreateRequest = CustomSchemaCreateRequest;
export type SchemaCreateResponse = CustomSchemaCreateResponse;

export type GovernanceStatusModel = 'Duplicated' | 'Recommended' | 'ReadOnly';
export type PackageDuplicateRequest = { sourcePackage: SchemaPackageDto; packageName: string; description?: string };
export type PackageDuplicateResponse = { packageId: string; packageName: string; packageSource: 'Tenant Defined'; workspaceRoute: string; governanceStatus: GovernanceStatusModel; permissions: PackagePermissionResponse; sourcePackage: SchemaPackageDto };

export type PackageImportRequest = { fileName: string };
export type PackageImportWarning = { message: string };
export type PackageImportError = { message: string };
export type PackageImportValidationResult = { errors: PackageImportError[]; warnings: PackageImportWarning[]; fieldCount: number; mappingCount: number; conflicts?: PackageImportWarning[] };
export type PackageImportSummary = { packageSource: SchemaPackageSource; packageVersion: string; schemaVersion: string; fileName: string; validation: PackageImportValidationResult };
export type PackageImportConfirmation = { workspaceRoute: string; packageId: string; packageName: string; status: 'Enabled' | 'Disabled' };
export type PackageImportResponse = PackageImportSummary & PackageImportConfirmation;

export type PackageExportRequest = { packageId: string };
export type PackageDownloadModel = { fileName: string; downloadUrl: string; size: number };
export type ExportErrorModel = { message: string };
export type ExportStatusModel = 'Idle' | 'Exporting' | 'Ready' | 'Failed';
export type PackageExportResponse = { packageId: string; packageName: string; packageVersion: string; schemaVersion: string; download: PackageDownloadModel; status: ExportStatusModel; errors: ExportErrorModel[] };

export type PackageVersionModel = { packageVersion: string; schemaVersion: string; createdDate: string; modifiedDate: string; source: SchemaPackageSource };
export type PackageMetadataModel = PackageVersionModel & { packageName: string; documentType: string };
export type VersionDisplayModel = PackageVersionModel & { heading: string; placeholderMessage: string };
