export type ReviewWorkspaceDocumentDto = {
  documentId: string;
  documentName: string;
  documentType: string;
  source: string;
  createdBy: string;
  createdAt: string;
  tenantId: string;
  pageCount?: number;
  documentUrl?: string;
  previewUrl?: string;
};

export type ReviewWorkspaceDocumentContentDto = {
  documentId: string;
  documentName: string;
  contentType: string;
  documentAvailable: boolean;
};

export type ReviewWorkspaceLifecycleStatus = 'Processing' | 'Needs Review' | 'Completed' | 'Failed';

export type ReviewWorkspaceLifecycleDto = {
  businessStatus: ReviewWorkspaceLifecycleStatus;
  currentStage: string;
  progress: number;
  lastUpdated: string;
  reviewStatus?: string;
};

export type ReviewWorkspaceClassificationSummaryDto = {
  documentType: string;
  classificationConfidence: number;
  classificationModel: string;
  classificationTimestamp?: string;
};

export type ReviewWorkspaceExtractionSummaryDto = {
  overallConfidence: number;
  fieldCount: number;
  highConfidenceFields: number;
  mediumConfidenceFields: number;
  lowConfidenceFields: number;
};

export type ReviewWorkspaceFieldValidationStatus = 'Validated' | 'PendingReview' | 'NeedsReview' | 'Valid' | 'Warning' | 'Error' | 'Missing';

export type ReviewWorkspaceLocationMetadataType = 'BoundingBox' | 'Polygon' | 'Coordinates' | 'Region';

export type ReviewWorkspaceLocationMetadataDto = {
  type: ReviewWorkspaceLocationMetadataType;
  pageNumber: number;
  x?: number;
  y?: number;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  points?: Array<{ x: number; y: number }>;
  units?: 'Percent' | 'Normalized' | 'Pixels' | 'Points';
};

export type ReviewWorkspaceExtractionFieldDto = {
  fieldName: string;
  fieldValue: string;
  confidence: number;
  pageNumber: number;
  source?: string;
  validationStatus: ReviewWorkspaceFieldValidationStatus;
  boundingBoxReference?: string;
  locationMetadata?: ReviewWorkspaceLocationMetadataDto | null;
};

export type ReviewWorkspaceViewerContextDto = {
  canOpen: boolean;
  canDownload: boolean;
  documentId?: string;
  previewUrl?: string;
  documentUrl?: string;
  pageCount?: number;
};

export type ReviewWorkspaceReviewContextDto = {
  entryPoint: 'Repository' | 'Direct' | 'DeepLink';
  mode: 'ReadOnly' | 'ReviewReady';
  notes?: string;
};

export type ReviewWorkspacePermissionDto = {
  canView: boolean;
  canDownload: boolean;
  canReview: boolean;
  canApprove: boolean;
  canReject: boolean;
};

export type DocumentReviewWorkspaceDto = {
  document: ReviewWorkspaceDocumentDto;
  lifecycle: ReviewWorkspaceLifecycleDto;
  classificationSummary: ReviewWorkspaceClassificationSummaryDto;
  extractionSummary: ReviewWorkspaceExtractionSummaryDto;
  extractionFields: ReviewWorkspaceExtractionFieldDto[];
  viewerContext: ReviewWorkspaceViewerContextDto;
  reviewContext: ReviewWorkspaceReviewContextDto;
  permissions: ReviewWorkspacePermissionDto;
};
