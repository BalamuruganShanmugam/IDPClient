import type { WorkflowStage } from '@/services/mockData';

/**
 * S-004R Phase 1 canonical vocabulary: 'ReviewRequired' is the canonical system value;
 * 'Review Required' (spaced) is kept in the union for inbound legacy payloads and is
 * normalized to 'ReviewRequired' at the boundary (see features/review-workspace/status).
 */
export type DocumentLifecycleStatus = 'Queued' | 'Processing' | 'Completed' | 'Failed' | 'ReviewRequired' | 'Review Required' | 'Uploaded';

export type DocumentLifecycleStageState = 'completed' | 'active' | 'pending' | 'failed';

export type DocumentLifecycleStage = {
  key: string;
  label: string;
  state: DocumentLifecycleStageState;
  updatedAt?: string;
  message?: string;
  route?: string;
};

export type DocumentLifecycleMetrics = {
  ocrConfidence: number;
  classificationConfidence: number;
  extractionConfidence: number;
  validationStatus: 'Passed' | 'Warning' | 'Failed';
};

export type DocumentRepositoryItemDto = {
  documentId: string;
  displayFileName: string;
  documentType: string;
  documentStatus: DocumentLifecycleStatus;
  /** Server-decided (S-012): the document was approved automatically; the client never computes this. */
  autoApproved?: boolean;
  currentStage: WorkflowStage;
  progress: number;
  status?: DocumentLifecycleStatus;
  workflowStage: WorkflowStage;
  confidence: number;
  source: string;
  receivedAt: string;
  uploadedBy: string;
  tenantId: string;
  updatedAt: string;
  fileSignature?: string;
  /** Server metadata (S005R FR-12). null / absent until the server has assigned it. */
  classificationConfidence?: number | null;
  schemaName?: string | null;
  schemaVersion?: string | null;
  /** Server-provided allowed actions for this document (S005R). */
  allowedActions?: string[];
  /** V1 export lifecycle (separate from document status). Absent on older servers = NotExported. */
  exportStatus?: string | null;
  exportDestination?: string | null;
  exportMappingName?: string | null;
  exportLastAttemptAt?: string | null;
  exportFailureMessage?: string | null;
  exportRetryAvailable?: boolean | null;
};

/** `confidence` is optional here: the workspace endpoint may not report one, and that must not read as 0%. */
export type DocumentWorkspaceDto = Omit<DocumentRepositoryItemDto, 'confidence'> & {
  confidence?: number;
  documentUrl?: string;
  previewUrl?: string;
  uploadedAt?: string;
  pageCount?: number;
};

export type DocumentStatusDto = {
  documentId: string;
  documentName: string;
  currentStage: WorkflowStage;
  documentStatus: DocumentLifecycleStatus;
  status: DocumentLifecycleStatus;
  progress: number;
  confidence: number;
  startedAt: string;
  startTime: string;
  lastUpdated: string;
  durationLabel: string;
  messages: string[];
  stages: DocumentLifecycleStage[];
  metrics: DocumentLifecycleMetrics;
  /** Server-provided allowed actions for this document (S005R). */
  allowedActions?: string[];
};

export type DocumentClassificationDto = {
  documentId: string;
  documentName: string;
  documentType: string;
  confidence: number;
  classificationModel: string;
  classificationVersion: string;
  classificationStatus: string;
  classifiedAt: string;
  allowOverride: boolean;
  candidateClasses: string[];
};

export type ExtractedFieldDto = {
  fieldName: string;
  fieldValue: string;
  confidence: number;
  pageNumber: number;
  source: string;
  validationStatus: string;
  boundingBoxReference?: string;
  locationMetadata?: FieldRegionDto | null;
  boundingBox?: FieldRegionDto | null;
  polygon?: Array<{ x: number; y: number }> | null;
  /** Where review places the field (schema path; a table cell is "Table.Column") and its table row; absent on older servers. */
  schemaPath?: string | null;
  rowIndex?: number | null;
};

export type FieldRegionDto = {
  pageNumber?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  points?: Array<{ x: number; y: number }>;
};

export type DocumentExtractionDto = {
  documentId: string;
  documentName: string;
  documentType: string;
  documentStatus: string;
  currentStage: string;
  progress: number;
  overallConfidence: number;
  extractedAt: string;
  extractionEngine: string;
  extractionVersion: string;
  coordinateUnit?: 'points' | 'normalized';
  fields: ExtractedFieldDto[];
};

export type ReviewValidationStatus = 'Valid' | 'Warning' | 'Error' | 'Missing';

export type ReviewFieldFormat = 'text' | 'date' | 'number' | 'identifier';

export type DocumentReviewFieldDto = {
  fieldName: string;
  fieldValue: string;
  originalValue: string;
  confidence: number;
  validationStatus: ReviewValidationStatus;
  validationMessage?: string;
  isRequired: boolean;
  maxLength?: number;
  pattern?: string;
  format?: ReviewFieldFormat;
  pageNumber?: number;
  boundingBoxReference?: string;
  editable?: boolean;
};

export type DocumentReviewAuditEntry = {
  action: string;
  at: string;
  actor: string;
  note?: string;
  status: 'Draft' | 'Approved' | 'Rejected' | 'Validated' | 'Edited';
};

export type DocumentReviewDto = {
  documentId: string;
  documentName: string;
  documentType: string;
  documentStatus: string;
  currentStage: string;
  progress: number;
  overallConfidence: number;
  reviewStatus: string;
  reviewMode: string;
  lastReviewedAt?: string;
  lastReviewedBy?: string;
  reviewerNotes?: string;
  rejectionReason?: string;
  fields: DocumentReviewFieldDto[];
  auditTrail: DocumentReviewAuditEntry[];
};
