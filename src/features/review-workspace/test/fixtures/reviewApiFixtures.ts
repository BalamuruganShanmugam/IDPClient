// S-004R test fixtures — server spec v2.0 DTOs (§21.3) as MSW-ready data.
// Fixtures are plain data; handlers live in handlers.ts. Scope: WP-CS004R-01 (fixtures + MSW handlers).

import type {
  ExtractionField,
  ReviewAuditEntry,
  ReviewQueueResponse,
  ReviewStatsResponse,
  ReviewWorkspaceResponse,
} from '../../types/review';

const iso = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();

export const tenantId = '3f8e13a2-9c4b-4d1e-8f22-2a2c2d2d2d01';

export const extractionFieldsFixture: ExtractionField[] = [
  {
    fieldId: 'f0000000-0000-0000-0000-000000000001',
    fieldName: 'InvoiceNumber',
    fieldValue: 'INV-1001',
    confidence: 0.97,
    source: 'extraction',
    pageNumber: 1,
    validationStatus: 'Validated',
    locationMetadata: { pageNumber: 1, x: 72, y: 110, width: 180, height: 14 },
  },
  {
    fieldId: 'f0000000-0000-0000-0000-000000000002',
    fieldName: 'TotalAmount',
    fieldValue: '1250.00',
    confidence: 0.62,
    source: 'extraction',
    pageNumber: 2,
    validationStatus: 'NeedsReview',
    locationMetadata: { pageNumber: 2, x: 380, y: 640, width: 120, height: 14 },
  },
  {
    fieldId: 'f0000000-0000-0000-0000-000000000003',
    fieldName: 'DueDate',
    fieldValue: null,
    confidence: 0,
    source: 'extraction',
    pageNumber: null,
    validationStatus: 'Missing',
    locationMetadata: null,
  },
];

export const reviewQueueResponseFixture: ReviewQueueResponse = {
  items: [
    {
      reviewId: 'a0000000-0000-0000-0000-00000000000a',
      documentName: 'invoice-1001.pdf',
      documentType: 'Invoice',
      reviewReason: 'LowConfidence',
      issueCount: 2,
      confidence: 0.62,
      reviewStatus: 'NeedsReview',
      updatedAt: iso(12),
    },
    {
      reviewId: 'a0000000-0000-0000-0000-00000000000b',
      documentName: 'invoice-1002.pdf',
      documentType: 'Invoice',
      reviewReason: 'MissingRequiredField',
      issueCount: 1,
      confidence: 0.88,
      reviewStatus: 'InReview',
      updatedAt: iso(90),
      assignedTo: 'u1000000-0000-0000-0000-000000000001',
      assignedToName: 'Reviewer One',
    },
  ],
  totalCount: 2,
  page: 1,
  pageSize: 10,
  hasMore: false,
};

/** Per-review workspace fixtures: keyed by reviewId, aligned with the queue fixture (§7/§8). */
export const reviewWorkspaceFixtures: Record<string, ReviewWorkspaceResponse> = {
  'a0000000-0000-0000-0000-00000000000a': {
  review: {
    reviewId: 'a0000000-0000-0000-0000-00000000000a',
    documentId: 'd0000000-0000-0000-0000-00000000000a',
    extractionId: 'e0000000-0000-0000-0000-00000000000a',
    documentName: 'invoice-1001.pdf',
    documentType: 'Invoice',
    reviewStatus: 'NeedsReview',
    reviewReason: 'LowConfidence',
    reasons: ['LowConfidence'],
    assignedTo: null,
    assignedToName: null,
    createdAt: iso(1440),
    updatedAt: iso(12),
    lock: null,
    notes: null,
    rowVersion: 'AAAAAgAH6TU=',
  },
    summary: {
      totalFields: 3,
      validatedFields: 1,
      needsReviewFields: 1,
      missingFields: 1,
      modifiedFields: 0,
      issueCount: 2,
      overallConfidence: 0.53,
    },
    viewer: {
      documentUrl: '/api/v1/documents/d0000000-0000-0000-0000-00000000000a/file',
      contentType: 'application/pdf',
      pageCount: 2,
      coordinateUnit: 'points',
    },
    fields: extractionFieldsFixture,
  },
  'a0000000-0000-0000-0000-00000000000b': {
    review: {
      reviewId: 'a0000000-0000-0000-0000-00000000000b',
      documentId: 'd0000000-0000-0000-0000-00000000000b',
      extractionId: 'e0000000-0000-0000-0000-00000000000b',
      documentName: 'invoice-1002.pdf',
      documentType: 'Invoice',
      reviewStatus: 'InReview',
      reviewReason: 'MissingRequiredField',
      reasons: ['MissingRequiredField'],
      assignedTo: 'u1000000-0000-0000-0000-000000000001',
      assignedToName: 'Reviewer One',
      createdAt: iso(1440),
      updatedAt: iso(90),
      lock: null,
      notes: null,
      rowVersion: 'AAAAAgAH6TU=',
    },
    summary: {
      totalFields: 8,
      validatedFields: 6,
      needsReviewFields: 1,
      missingFields: 1,
      modifiedFields: 0,
      issueCount: 1,
      overallConfidence: 0.88,
    },
    viewer: {
      documentUrl: '/api/v1/documents/d0000000-0000-0000-0000-00000000000b/file',
      contentType: 'application/pdf',
      pageCount: 2,
      coordinateUnit: 'points',
    },
    fields: extractionFieldsFixture,
  },
} as unknown as Record<string, ReviewWorkspaceResponse>;

/** Primary workspace fixture (first queue item) for backwards compatibility. */
export const reviewWorkspaceResponseFixture: ReviewWorkspaceResponse =
  reviewWorkspaceFixtures['a0000000-0000-0000-0000-00000000000a']!;

export const reviewAuditEntriesFixture: ReviewAuditEntry[] = [
  {
    auditId: 'c0000000-0000-0000-0000-000000000001',
    reviewId: 'a0000000-0000-0000-0000-00000000000a',
    tenantId,
    eventType: 'ReviewCreated',
    occurredAt: iso(1440),
    actor: { id: 'u1000000-0000-0000-0000-000000000001', name: 'System', role: 'System' },
  },
  {
    auditId: 'c0000000-0000-0000-0000-000000000002',
    reviewId: 'a0000000-0000-0000-0000-00000000000a',
    tenantId,
    eventType: 'FieldModified',
    occurredAt: iso(60),
    actor: { id: 'u1000000-0000-0000-0000-000000000001', name: 'Reviewer One', role: 'Reviewer' },
    fieldChanges: [
      {
        fieldId: 'f0000000-0000-0000-0000-000000000002',
        fieldName: 'TotalAmount',
        before: { fieldValue: '1250.00', validationStatus: 'NeedsReview', locationMetadata: null },
        after: { fieldValue: '1350.00', validationStatus: 'Modified', locationMetadata: null },
      },
    ],
  },
];

export const reviewAuditResponseFixture = {
  items: reviewAuditEntriesFixture,
  totalCount: reviewAuditEntriesFixture.length,
  page: 1,
  pageSize: 10,
  hasMore: false,
} satisfies ReviewAuditResponseLike;

type ReviewAuditResponseLike = {
  items: ReviewAuditEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

export const reviewStatsResponseFixture: ReviewStatsResponse = {
  byStatus: { NeedsReview: 1, InReview: 1, Approved: 0, Rejected: 0 },
  byReason: {
    LowConfidence: 1,
    MissingRequiredField: 1,
    ValidationError: 0,
    ClassificationUncertain: 0,
    ManualReviewRequired: 0,
  },
  averageReviewDurationSeconds: 480,
  oldestNeedsReviewAt: iso(1440),
};

export const problemDetailsFixtures = {
  validation422: {
    type: 'https://bold.idp/errors/unprocessable-entity',
    title: 'Validation failed',
    status: 422,
    errors: [{ field: 'fields[TotalAmount]', message: 'Total amount is required.', code: 'required' }],
    correlationId: 'cf000000-0000-0000-0000-000000000001',
  },
  lockConflict409: {
    type: 'https://bold.idp/errors/state-conflict',
    title: 'The review was changed elsewhere.',
    status: 409,
    currentStatus: 'InReview' as const,
    correlationId: 'cf000000-0000-0000-0000-000000000002',
  },
  locked423: {
    type: 'https://bold.idp/errors/review-locked',
    title: 'This review is locked.',
    status: 423,
    lockedBy: 'u1000000-0000-0000-0000-000000000002',
    expiresAt: iso(-30),
    correlationId: 'cf000000-0000-0000-0000-000000000003',
  },
};