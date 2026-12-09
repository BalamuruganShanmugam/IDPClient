import type { DocumentRepositoryItemDto, DocumentLifecycleStatus } from '@/features/documents/models';
import type { WorkflowStage } from '@/services/mockData';

export type RepositoryDocumentStatus = DocumentLifecycleStatus;

export type RepositoryDocument = DocumentRepositoryItemDto;

export type RepositoryStatusFilter = 'All' | RepositoryDocumentStatus;
export type RepositoryTypeFilter = 'All' | string;
export type RepositoryStageFilter = 'All' | WorkflowStage;

export type RepositoryFilters = {
  searchText: string;
  status: RepositoryStatusFilter;
  documentType: RepositoryTypeFilter;
  workflowStage: RepositoryStageFilter;
  source: 'All' | string;
};

export type RepositoryMetrics = {
  totalDocuments: number;
  uploadedDocuments: number;
  processingDocuments: number;
  reviewReadyDocuments: number;
  completedDocuments: number;
  failedDocuments: number;
};

export type RepositoryDialogState = {
  kind: 'none' | 'delete';
  documentId?: string;
};

export type RepositorySortKey = 'receivedAtDesc' | 'receivedAtAsc' | 'confidenceDesc' | 'confidenceAsc' | 'nameAsc';

export type RepositorySelection = {
  selectedDocumentId?: string;
};

export type DocumentRepositoryState = {
  items: RepositoryDocument[];
  loading: boolean;
  error: string | null;
  filters: RepositoryFilters;
  sortBy: RepositorySortKey;
  page: number;
  pageSize: number;
  dialog: RepositoryDialogState;
  selection: RepositorySelection;
};

export type RepositoryPageViewModel = {
  items: RepositoryDocument[];
  metrics: RepositoryMetrics;
  totalItems: number;
  pageCount: number;
  page: number;
  pageSize: number;
};

export type RepositoryActionHandlers = {
  onOpenDocument: (documentId: string) => void;
  onOpenStatus: (documentId: string) => void;
  onOpenClassification: (documentId: string) => void;
  onOpenExtraction: (documentId: string) => void;
  onOpenReview: (documentId: string) => void;
  onDownload: (documentId: string) => void;
  onDelete: (documentId: string) => void;
  onComplete: (documentId: string) => void;
  onRequestReview: (documentId: string) => void;
};

/** Display-only labels; business logic and URLs use the canonical values. */
export const REPOSITORY_STATUS_LABELS = { Processing: 'Processing', Ready: 'Review Required', ReviewRequired: 'Review Required', InReview: 'In Review', Completed: 'Completed', Rejected: 'Rejected', Failed: 'Failed' } as const;

/** V1 statuses. `Ready` is historical only: it is never produced by normalization and renders as Review Required. */
export type RepositoryBusinessStatus = 'Processing' | 'Ready' | 'ReviewRequired' | 'InReview' | 'Completed' | 'Rejected' | 'Failed';

/** Statuses offered by the V1 filters and counters. */
export type RepositoryActiveStatus = Exclude<RepositoryBusinessStatus, 'Ready'>;

/** Empty-state copy per status filter, used when the repository has no documents for the selected filter. */
export const REPOSITORY_EMPTY_MESSAGES: Record<'All' | RepositoryBusinessStatus, { title: string; description: string }> = {
  All: { title: 'No documents yet.', description: 'Upload a document to get started.' },
  Processing: { title: 'No documents are being processed.', description: 'Documents appear here while they are queued or being extracted.' },
  Ready: { title: 'No documents need review.', description: 'Documents appear here when extraction needs a manual review.' },
  ReviewRequired: { title: 'No documents need review.', description: 'Documents appear here when extraction needs a manual review.' },
  InReview: { title: 'No documents are in review.', description: 'Documents appear here while a reviewer is working on them.' },
  Rejected: { title: 'No rejected documents.', description: 'Documents appear here after a reviewer rejects them.' },
  Completed: { title: 'No completed documents yet.', description: 'Documents appear here after review is approved and processing completes.' },
  Failed: { title: 'No failed documents.', description: 'Documents appear here if processing fails.' },
};

export const REPOSITORY_EMPTY_FILTERED_MESSAGE = {
  title: 'No documents found.',
  description: 'Try a different search term or clear the current filters.',
};

export type RepositoryInboxDocument = Omit<RepositoryDocument, 'confidence'> & {
  /** Server classification confidence, 0.0 to 1.0. null when the server did not send one. */
  confidence: number | null;
  repositoryStatus: RepositoryBusinessStatus;
  repositoryConfidenceBand: 'High' | 'Medium' | 'Low';
  /** Display text from the shared metadata formatter. */
  schemaName: string;
  schemaVersion: string;
  assignedReviewer: string;
};

export type RepositoryInboxMetrics = {
  totalDocuments: number;
  processingDocuments: number;
  needsReviewDocuments: number;
  /** Historical only; V1 servers no longer produce Ready. */
  readyDocuments?: number;
  inReviewDocuments?: number;
  rejectedDocuments?: number;
  completedDocuments: number;
  failedDocuments: number;
  averageConfidence: number;
  /** Export lifecycle counts, separate from document status. */
  exportSummary?: Record<'Queued' | 'Exporting' | 'Exported' | 'ExportFailed', number>;
};

/** Choices for the Type, Schema and Source filters: every value present in the loaded documents, before any filter. */
export type RepositoryFilterOptions = {
  documentTypes: string[];
  schemaNames: string[];
  /** Raw source values as the server stores them (e.g. "bold-idp-web"); shown with sourceLabel(). */
  sources: string[];
};

export type RepositoryInboxViewModel = {
  items: RepositoryInboxDocument[];
  totalItems: number;
  page: number;
  pageSize: number;
  pageCount: number;
  metrics: RepositoryInboxMetrics;
  /** Absent on view models built before the filters existed (e.g. the loading fallback). */
  filterOptions?: RepositoryFilterOptions;
};
