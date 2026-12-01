import { buildApiUrl } from '@/services/apiRoutes';
import type {
  DocumentReviewWorkspaceDto,
  ReviewWorkspaceClassificationSummaryDto,
  ReviewWorkspaceDocumentDto,
  ReviewWorkspaceExtractionFieldDto,
  ReviewWorkspaceExtractionSummaryDto,
  ReviewWorkspaceFieldValidationStatus,
  ReviewWorkspaceLocationMetadataDto,
  ReviewWorkspaceLifecycleDto,
  ReviewWorkspacePermissionDto,
  ReviewWorkspaceReviewContextDto,
  ReviewWorkspaceViewerContextDto,
} from '../models';

const REVIEW_WORKSPACE_TIMEOUT_MS = 15_000;

export class ReviewWorkspaceApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ReviewWorkspaceApiError';
    this.status = status;
  }
}

type RecordLike = Record<string, unknown>;

type ReviewWorkspaceApiField = {
  fieldName: string;
  fieldValue: string;
  confidence: number;
  pageNumber: number;
  source?: string;
  validationStatus: ReviewWorkspaceFieldValidationStatus;
  boundingBoxReference?: string;
  locationMetadata?: RecordLike;
};

type ReviewWorkspaceApiResponse = {
  document?: RecordLike;
  lifecycle?: RecordLike;
  classification?: RecordLike;
  classificationSummary?: RecordLike;
  extraction?: RecordLike;
  extractionSummary?: RecordLike;
  extractionFields?: ReviewWorkspaceApiField[];
  viewer?: RecordLike;
  viewerContext?: RecordLike;
  review?: RecordLike;
  reviewContext?: RecordLike;
  permissions?: RecordLike;
};

function asRecord(value: unknown): RecordLike | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as RecordLike : undefined;
}

function asString(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback = false) {
  return typeof value === 'boolean' ? value : fallback;
}

function asLocationMetadata(value: unknown): ReviewWorkspaceLocationMetadataDto | null {
  const record = asRecord(value);

  if (!record) {
    return null;
  }

  const x = typeof record.x === 'number' ? record.x : typeof record.X === 'number' ? record.X : undefined;
  const y = typeof record.y === 'number' ? record.y : typeof record.Y === 'number' ? record.Y : undefined;

  const points = Array.isArray(record.points)
    ? record.points
        .map((point) => {
          const pointRecord = asRecord(point);
          return pointRecord && typeof pointRecord.x === 'number' && typeof pointRecord.y === 'number'
            ? { x: pointRecord.x, y: pointRecord.y }
            : null;
        })
        .filter((point): point is { x: number; y: number } => point !== null)
    : undefined;

  return {
    type: asString(record.type, 'BoundingBox') as ReviewWorkspaceLocationMetadataDto['type'],
    pageNumber: asNumber(record.pageNumber, 0),
    x,
    y,
    left: typeof record.left === 'number' ? record.left : undefined,
    top: typeof record.top === 'number' ? record.top : undefined,
    width: typeof record.width === 'number' ? record.width : undefined,
    height: typeof record.height === 'number' ? record.height : undefined,
    points,
    units: asString(record.units, '') as ReviewWorkspaceLocationMetadataDto['units'],
  };
}

function parseErrorMessage(response: Response) {
  return response.json()
    .then((body: unknown) => {
      const record = asRecord(body);
      const message = record ? asString(record.message ?? record.error) : '';
      return message || `Request failed with status ${response.status}`;
    })
    .catch(() => `Request failed with status ${response.status}`);
}

async function requestReviewWorkspace(documentId: string): Promise<ReviewWorkspaceApiResponse> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REVIEW_WORKSPACE_TIMEOUT_MS);

  try {
    const response = await fetch(buildApiUrl(`/api/v1/documents/${documentId}/review-workspace`), {
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ReviewWorkspaceApiError(await parseErrorMessage(response), response.status);
    }

    return (await response.json()) as ReviewWorkspaceApiResponse;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ReviewWorkspaceApiError('Request timed out', 408);
    }

    throw error instanceof Error ? error : new Error('Request failed');
  } finally {
    window.clearTimeout(timeout);
  }
}

function buildExtractionSummary(fields: ReviewWorkspaceExtractionFieldDto[], summary?: RecordLike): ReviewWorkspaceExtractionSummaryDto {
  if (summary) {
    return {
      overallConfidence: asNumber(summary.overallConfidence),
      fieldCount: asNumber(summary.fieldCount, fields.length),
      highConfidenceFields: asNumber(summary.highConfidenceFields),
      mediumConfidenceFields: asNumber(summary.mediumConfidenceFields),
      lowConfidenceFields: asNumber(summary.lowConfidenceFields),
    };
  }

  const fieldCount = fields.length;
  const highConfidenceFields = fields.filter((field) => field.confidence >= 95).length;
  const mediumConfidenceFields = fields.filter((field) => field.confidence >= 80 && field.confidence < 95).length;
  const lowConfidenceFields = fields.filter((field) => field.confidence < 70).length;
  const overallConfidence = fieldCount > 0
    ? Math.round(fields.reduce((sum, field) => sum + field.confidence, 0) / fieldCount)
    : 0;

  return {
    overallConfidence,
    fieldCount,
    highConfidenceFields,
    mediumConfidenceFields,
    lowConfidenceFields,
  };
}

function toDocumentDto(record: RecordLike | undefined): ReviewWorkspaceDocumentDto {
  if (!record) {
    throw new ReviewWorkspaceApiError('Review workspace document payload was missing.', 500);
  }

  return {
    documentId: asString(record.documentId),
    documentName: asString(record.documentName),
    documentType: asString(record.documentType),
    source: asString(record.source),
    createdBy: asString(record.createdBy),
    createdAt: asString(record.createdAt),
    tenantId: asString(record.tenantId),
    pageCount: asNumber(record.pageCount, 0),
    documentUrl: asString(record.documentUrl, ''),
    previewUrl: asString(record.previewUrl, ''),
  };
}

function toLifecycleDto(record: RecordLike | undefined): ReviewWorkspaceLifecycleDto {
  if (!record) {
    throw new ReviewWorkspaceApiError('Review workspace lifecycle payload was missing.', 500);
  }

  return {
    businessStatus: asString(record.businessStatus, 'Processing') as ReviewWorkspaceLifecycleDto['businessStatus'],
    currentStage: asString(record.currentStage),
    progress: asNumber(record.progress),
    lastUpdated: asString(record.lastUpdated),
    reviewStatus: asString(record.reviewStatus, ''),
  };
}

function toClassificationDto(record: RecordLike | undefined, fallbackDocumentType = ''): ReviewWorkspaceClassificationSummaryDto {
  if (!record) {
    return {
      documentType: fallbackDocumentType,
      classificationConfidence: 0,
      classificationModel: 'Unavailable',
      classificationTimestamp: '',
    };
  }

  return {
    documentType: asString(record.documentType, fallbackDocumentType),
    classificationConfidence: asNumber(record.classificationConfidence ?? record.confidence),
    classificationModel: asString(record.classificationModel ?? record.modelName, 'Unavailable'),
    classificationTimestamp: asString(record.classificationTimestamp ?? record.classifiedAt, ''),
  };
}

function toFieldDto(field: ReviewWorkspaceApiField): ReviewWorkspaceExtractionFieldDto {
  return {
    fieldName: field.fieldName,
    fieldValue: field.fieldValue,
    confidence: field.confidence,
    pageNumber: field.pageNumber,
    source: asString(field.source, ''),
    validationStatus: field.validationStatus,
    boundingBoxReference: asString(field.boundingBoxReference, ''),
    locationMetadata: asLocationMetadata(field.locationMetadata),
  };
}

function toViewerContextDto(record: RecordLike | undefined): ReviewWorkspaceViewerContextDto {
  if (!record) {
    return {
      canOpen: true,
      canDownload: true,
    };
  }

  return {
    canOpen: asBoolean(record.canOpen, true),
    canDownload: asBoolean(record.canDownload, true),
    documentId: asString(record.documentId, ''),
    previewUrl: asString(record.previewUrl, ''),
    documentUrl: asString(record.documentUrl, ''),
    pageCount: asNumber(record.pageCount, 0),
  };
}

function toReviewContextDto(record: RecordLike | undefined): ReviewWorkspaceReviewContextDto {
  if (!record) {
    return {
      entryPoint: 'Repository',
      mode: 'ReadOnly',
    };
  }

  return {
    entryPoint: asString(record.entryPoint, 'Repository') as ReviewWorkspaceReviewContextDto['entryPoint'],
    mode: asString(record.mode, 'ReadOnly') as ReviewWorkspaceReviewContextDto['mode'],
    notes: asString(record.notes, ''),
  };
}

function toPermissionsDto(record: RecordLike | undefined): ReviewWorkspacePermissionDto {
  if (!record) {
    return {
      canView: true,
      canDownload: true,
      canReview: false,
      canApprove: false,
      canReject: false,
    };
  }

  return {
    canView: asBoolean(record.canView, true),
    canDownload: asBoolean(record.canDownload, true),
    canReview: asBoolean(record.canReview, false),
    canApprove: asBoolean(record.canApprove, false),
    canReject: asBoolean(record.canReject, false),
  };
}

export async function fetchReviewWorkspace(documentId: string): Promise<DocumentReviewWorkspaceDto> {
  const response = await requestReviewWorkspace(documentId);
  const extractionRecord = asRecord(response.extraction);
  const fields = Array.isArray(extractionRecord?.fields)
    ? extractionRecord.fields.map(toFieldDto)
    : Array.isArray(response.extractionFields)
      ? response.extractionFields.map(toFieldDto)
      : [];
  const document = toDocumentDto(asRecord(response.document));
  const classificationRecord = asRecord(response.classification) ?? asRecord(response.classificationSummary);
  const extractionSummaryRecord = asRecord(extractionRecord?.summary) ?? asRecord(response.extractionSummary);
  const viewerRecord = asRecord(response.viewer) ?? asRecord(response.viewerContext);
  const reviewRecord = asRecord(response.review) ?? asRecord(response.reviewContext);

  return {
    document,
    lifecycle: toLifecycleDto(asRecord(response.lifecycle)),
    classificationSummary: toClassificationDto(classificationRecord, document.documentType),
    extractionSummary: buildExtractionSummary(fields, extractionSummaryRecord),
    extractionFields: fields,
    viewerContext: toViewerContextDto(viewerRecord),
    reviewContext: toReviewContextDto(reviewRecord),
    permissions: toPermissionsDto(asRecord(response.permissions)),
  };
}
