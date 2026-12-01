export type SchemaArtifactType = 'Schema' | 'Classifier' | 'Mappings' | 'Tests' | 'Documentation' | 'Unknown';

export type SchemaPackageManifest = {
  packageId: string;
  schema: string;
  classifier: string;
  mappings: string[];
  tests: string[];
  documentation: string;
};

export type ArtifactModel = {
  id: string;
  name: string;
  type: SchemaArtifactType;
  manifestPath: string;
  readOnly: boolean;
};

import type { PackagePermissionResponse } from '../governance/packageGovernancePolicy';

export type ValidationSummary = {
  errors: number;
  warnings: number;
  information: number;
};

export type WorkspaceModel = {
  packageId: string;
  manifest: SchemaPackageManifest;
  artifacts: ArtifactModel[];
  validation: ValidationSummary;
  source: 'System' | 'Imported' | 'Tenant Defined';
  status: 'Enabled' | 'Disabled';
  packageName: string;
  documentType: string;
  schemaVersion: string;
  packageVersion: string;
  updatedBy: string;
  updatedDate: string;
  createdDate: string;
  readOnly: boolean;
  conflictDetected: boolean;
  permissions: PackagePermissionResponse;
};

export type SchemaFieldType = 'string' | 'number' | 'decimal' | 'integer' | 'date' | 'boolean' | 'currency' | 'table';
export type SchemaFieldModel = { id: string; name: string; dataType: SchemaFieldType; required: boolean; pattern: string; allowedValues: string[]; displayOrder: number };
export type SchemaDefinitionModel = { fields: SchemaFieldModel[] };
export type SchemaDesignerState = { packageId: string; packageSource: WorkspaceModel['source']; archived: boolean; packageState: 'Enabled' | 'Disabled'; definition: SchemaDefinitionModel; serverErrors: SchemaFieldError[]; dirty: boolean; jsonView: boolean; permissions: PackagePermissionResponse };
export type SchemaSaveRequest = { packageId: string; definition: SchemaDefinitionModel };
export type SchemaSaveResponse = { definition: SchemaDefinitionModel; serverErrors: SchemaFieldError[]; packageState: 'Enabled' | 'Disabled' };
export type SchemaFieldError = { fieldId?: string; fieldName?: string; message: string };

export type ClassifierKeywordModel = { id: string; keyword: string; weight: number; displayOrder: number };
export type ClassifierRegexPatternModel = { id: string; pattern: string; description: string; displayOrder: number };
export type ClassifierExamplePhraseModel = { id: string; phrase: string; displayOrder: number };
export type ThresholdConfiguration = { minimum: number; maximum: number; defaultValue: number };
export type LlmEscalationConfiguration = { enabled: boolean; threshold: number; provider: 'Azure OpenAI' | 'OpenAI' | 'Custom' };
export type ClassifierDefinitionModel = { keywords: ClassifierKeywordModel[]; regexPatterns: ClassifierRegexPatternModel[]; examplePhrases: ClassifierExamplePhraseModel[]; threshold: ThresholdConfiguration; confidenceRules: string[]; llmEscalation: LlmEscalationConfiguration };
export type ClassifierDesignerState = { packageId: string; packageSource: WorkspaceModel['source']; archived: boolean; packageState: 'Enabled' | 'Disabled'; definition: ClassifierDefinitionModel; serverErrors: ClassifierValidationError[]; dirty: boolean; jsonView: boolean; permissions: PackagePermissionResponse };
export type ClassifierSaveRequest = { packageId: string; definition: ClassifierDefinitionModel; threshold: ThresholdConfiguration };
export type ClassifierSaveResponse = { definition: ClassifierDefinitionModel; serverErrors: ClassifierValidationError[]; packageState: 'Enabled' | 'Disabled' };
export type ClassifierValidationError = { fieldId?: string; fieldName?: string; message: string };

export type MappingDestinationType = 'SAP' | 'Oracle' | 'Microsoft Dynamics' | 'NetSuite' | 'Custom REST' | 'Custom Destination';
export type MappingTransformType = 'Direct' | 'Concatenate' | 'Split' | 'FormatDate' | 'FormatNumber' | 'Lookup' | 'CustomExpression';
export type MappingRuleModel = { id: string; sourceField: string; destinationField: string; transform: MappingTransformType; transformConfiguration: string; warning: string; displayOrder: number };
export type DestinationDefinitionModel = { destinationType: MappingDestinationType; destinationName: string; destinationField: string; description: string };
export type TransformDefinitionModel = { name: MappingTransformType; configurationLabel: string };
export type MappingWarningModel = { fieldId?: string; fieldName?: string; message: string };
export type MappingDefinitionModel = { packageId: string; destinationType: MappingDestinationType; destinationName: string; destinationField: string; mappings: MappingRuleModel[]; customDestination: DestinationDefinitionModel; warnings: MappingWarningModel[] };
export type MappingDesignerState = { packageId: string; packageSource: WorkspaceModel['source']; archived: boolean; packageState: 'Enabled' | 'Disabled'; schemaFields: SchemaFieldModel[]; definition: MappingDefinitionModel; serverWarnings: MappingWarningModel[]; serverErrors: MappingValidationError[]; dirty: boolean; jsonView: boolean; permissions: PackagePermissionResponse };
export type MappingSaveRequest = { packageId: string; definition: MappingDefinitionModel };
export type MappingSaveResponse = { definition: MappingDefinitionModel; serverWarnings: MappingWarningModel[]; serverErrors: MappingValidationError[]; packageState: 'Enabled' | 'Disabled' };
export type MappingValidationError = { fieldId?: string; fieldName?: string; message: string };

export type TestAssetExpectedFieldModel = { id: string; name: string; displayOrder: number };
export type TestAssetModel = { id: string; sampleFileName: string; expectedClassification: string; expectedSchema: string; expectedFields: TestAssetExpectedFieldModel[]; expectedJson: string; isPlaceholder: boolean; displayOrder: number };
export type TestAssetDefinitionModel = { assets: TestAssetModel[] };
export type TestAssetEditorState = { packageId: string; packageSource: WorkspaceModel['source']; archived: boolean; packageState: 'Enabled' | 'Disabled'; definition: TestAssetDefinitionModel; serverErrors: TestAssetValidationError[]; dirty: boolean; jsonView: boolean; permissions: PackagePermissionResponse };
export type TestAssetSaveRequest = { packageId: string; definition: TestAssetDefinitionModel };
export type TestAssetSaveResponse = { definition: TestAssetDefinitionModel; serverErrors: TestAssetValidationError[]; packageState: 'Enabled' | 'Disabled' };
export type TestAssetValidationError = { fieldId?: string; fieldName?: string; message: string };
export type TestAssetListItemModel = TestAssetModel;

export type ReadmeSectionName = 'Business Description' | 'Schema Description' | 'Field Notes' | 'Version Notes' | 'ERP Notes' | 'Migration Notes' | 'Known Issues';
export type ReadmeSectionModel = { name: ReadmeSectionName; content: string; displayOrder: number };
export type PackageReadmeModel = { packageId: string; sections: ReadmeSectionModel[] };
export type ReadmeEditorState = { packageId: string; packageSource: WorkspaceModel['source']; archived: boolean; packageState: 'Enabled' | 'Disabled'; content: string; serverErrors: ReadmeValidationError[]; dirty: boolean; previewOpen: boolean; permissions: PackagePermissionResponse };
export type ReadmeSaveRequest = { packageId: string; content: string };
export type ReadmeSaveResponse = { content: string; serverErrors: ReadmeValidationError[]; packageState: 'Enabled' | 'Disabled' };
export type ReadmeValidationError = { fieldName?: string; message: string };
