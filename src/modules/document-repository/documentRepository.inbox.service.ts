import { resolveReceivedAt, resolveUpdatedAt } from './documentFields';
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import type { DocumentRepositoryItemDto } from '@/features/documents/models';
import type { RepositoryBusinessStatus, RepositoryFilterOptions, RepositoryInboxDocument, RepositoryInboxMetrics, RepositoryInboxViewModel, RepositorySortKey } from './types';

export type RepositoryInboxQueryParams = {
  page: number;
  pageSize: number;
  searchText?: string;
  status?: 'All' | RepositoryBusinessStatus;
  sortBy?: RepositorySortKey;
  source?: 'All' | string;
  documentType?: 'All' | string;
  schemaName?: 'All' | string;
  exportStatus?: 'All' | string;
  confidenceBand?: 'All' | 'High' | 'Medium' | 'Low';
  assignedReviewer?: 'All' | string;
};

import { summarizeExports, toExportStatus } from '@/features/review-workspace/fieldReview/exportStatus';
import { confidenceToPercent, documentConfidence, formatDocumentType, formatSchemaName, formatSchemaVersion, MISSING_TEXT } from '@/shared/metadata';

function normalizeDate(value: string | undefined, fallback: string) {
  if (!value) {
    return fallback;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

function readClassificationConfidence(document: DocumentRepositoryItemDto): number | null {
  return documentConfidence(document);
}

// Bands keep their existing 90 / 75 percent cut-offs; the server value (0.0 to 1.0) is only scaled for the comparison.
function getConfidenceBand(confidence: number | null): RepositoryInboxDocument['repositoryConfidenceBand'] {
  const percent = confidenceToPercent(confidence) ?? 0;

  if (percent >= 90) {
    return 'High';
  }

  if (percent >= 70) {
    return 'Medium';
  }

  return 'Low';
}

// A document without a confidence always sorts last.
function compareConfidence(left: number | null, right: number | null, direction: 1 | -1) {
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return (left - right) * direction;
}

function unwrapRepositoryPayload(response: unknown) {
  if (response && typeof response === 'object' && !Array.isArray(response)) {
    const payload = response as { data?: unknown };

    if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
      return payload.data;
    }
  }

  return response;
}

/**
 * Single normalization point: the canonical lifecycle status is the server's `document.status`
 * (legacy `documentStatus` only when `status` is absent). Never derived from stage fields.
 */
export function normalizeRepositoryStatus(raw: unknown): RepositoryBusinessStatus {
  switch (typeof raw === 'string' ? raw.replace(/[^a-z]/gi, '').toLowerCase() : '') {
    // V1: Ready is no longer an active status. Historical Ready records are shown as Review Required.
    case 'ready':
    case 'reviewrequired':
    case 'needsreview':
      return 'ReviewRequired';
    case 'inreview':
      return 'InReview';
    case 'rejected':
      return 'Rejected';
    case 'completed':
    case 'approved':
    case 'success':
      return 'Completed';
    case 'failed':
      return 'Failed';
    default:
      return 'Processing';
  }
}

function getRepositoryStatus(document: DocumentRepositoryItemDto): RepositoryBusinessStatus {
  return normalizeRepositoryStatus(document.status ?? document.documentStatus ?? (document as { businessStatus?: string }).businessStatus);
}

function normalizeDocument(document: DocumentRepositoryItemDto): RepositoryInboxDocument {
  const displayFileName = document.displayFileName ?? `${document.documentId}.pdf`;
  const receivedAt = normalizeDate(resolveReceivedAt(document), new Date().toISOString());
  const updatedAt = normalizeDate(resolveUpdatedAt(document), receivedAt);
  const confidence = readClassificationConfidence(document);
  const repositoryStatus = getRepositoryStatus(document);
  const documentType = formatDocumentType(document.documentType);

  return {
    ...document,
    displayFileName,
    documentType,
    receivedAt,
    updatedAt,
    confidence,
    repositoryStatus,
    repositoryConfidenceBand: getConfidenceBand(confidence),
    schemaName: formatSchemaName(document.schemaName),
    schemaVersion: formatSchemaVersion(document.schemaVersion),
    assignedReviewer: document.uploadedBy ?? 'Unassigned',
  };
}

function extractItems(response: unknown) {
  const payload = unwrapRepositoryPayload(response);

  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === 'object') {
    const record = payload as {
      data?: unknown;
      items?: unknown;
      result?: unknown;
    };

    if (Array.isArray(record.data)) {
      return record.data;
    }

    if (Array.isArray(record.items)) {
      return record.items;
    }

    if (Array.isArray(record.result)) {
      return record.result;
    }
  }

  return [];
}

function parseServerPage(response: unknown, fallbackPage: number, fallbackPageSize: number, fallbackTotal: number) {
  const payload = unwrapRepositoryPayload(response);

  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const record = payload as {
      page?: number;
      pageSize?: number;
      total?: number;
      totalItems?: number;
      pageCount?: number;
    };

    return {
      page: typeof record.page === 'number' ? record.page : fallbackPage,
      pageSize: typeof record.pageSize === 'number' ? record.pageSize : fallbackPageSize,
      totalItems: typeof record.totalItems === 'number'
        ? record.totalItems
        : typeof record.total === 'number'
          ? record.total
          : fallbackTotal,
      pageCount: typeof record.pageCount === 'number'
        ? record.pageCount
        : Math.max(1, Math.ceil((typeof record.totalItems === 'number' ? record.totalItems : fallbackTotal) / fallbackPageSize)),
    };
  }

  return {
    page: fallbackPage,
    pageSize: fallbackPageSize,
    totalItems: fallbackTotal,
    pageCount: Math.max(1, Math.ceil(fallbackTotal / fallbackPageSize)),
  };
}

function sortDocuments(items: RepositoryInboxDocument[], sortBy: RepositorySortKey) {
  const sorted = [...items];

  sorted.sort((left, right) => {
    switch (sortBy) {
      case 'receivedAtAsc':
        return left.receivedAt.localeCompare(right.receivedAt);
      case 'confidenceAsc':
        return compareConfidence(left.confidence, right.confidence, 1);
      case 'confidenceDesc':
        return compareConfidence(left.confidence, right.confidence, -1);
      case 'nameAsc':
        return left.displayFileName.localeCompare(right.displayFileName);
      case 'receivedAtDesc':
      default:
        return right.receivedAt.localeCompare(left.receivedAt);
    }
  });

  return sorted;
}

function filterDocuments(items: RepositoryInboxDocument[], params: RepositoryInboxQueryParams) {
  const searchText = (params.searchText ?? '').trim().toLowerCase();
  const documentType = (params.documentType ?? 'All').trim().toLowerCase();
  const schemaName = (params.schemaName ?? 'All').trim().toLowerCase();
  const source = (params.source ?? 'All').trim().toLowerCase();
  const assignedReviewer = (params.assignedReviewer ?? 'All').trim().toLowerCase();
  const confidenceBand = params.confidenceBand ?? 'All';

  return items.filter((document) => {
    const matchesSearch = !searchText
      || document.displayFileName.toLowerCase().includes(searchText)
      || document.documentId.toLowerCase().includes(searchText)
      || document.documentType.toLowerCase().includes(searchText)
      || document.schemaName.toLowerCase().includes(searchText)
      || document.uploadedBy.toLowerCase().includes(searchText);

    const matchesStatus = !params.status || params.status === 'All' || document.repositoryStatus === normalizeRepositoryStatus(params.status);
    const matchesDocumentType = !documentType || documentType === 'all' || document.documentType.toLowerCase() === documentType;
    const matchesSchema = !schemaName || schemaName === 'all' || document.schemaName.toLowerCase() === schemaName;
    const matchesSource = !source || source === 'all' || document.source.toLowerCase() === source;
    const matchesReviewer = !assignedReviewer || assignedReviewer === 'all' || document.assignedReviewer.toLowerCase() === assignedReviewer;
    const matchesConfidence = confidenceBand === 'All' || document.repositoryConfidenceBand === confidenceBand;
    const matchesExport = !params.exportStatus || params.exportStatus === 'All' || toExportStatus(document.exportStatus) === toExportStatus(params.exportStatus);

    return matchesSearch && matchesStatus && matchesDocumentType && matchesSchema && matchesSource && matchesReviewer && matchesConfidence && matchesExport;
  });
}

function buildMetrics(items: RepositoryInboxDocument[]): RepositoryInboxMetrics {
  const totalDocuments = items.length;
  const reported = items.filter((document): document is RepositoryInboxDocument & { confidence: number } => document.confidence !== null);
  const percentTotal = reported.reduce((sum, document) => sum + (confidenceToPercent(document.confidence) ?? 0), 0);

  return {
    totalDocuments,
    processingDocuments: items.filter((item) => item.repositoryStatus === 'Processing').length,
    needsReviewDocuments: items.filter((item) => item.repositoryStatus === 'ReviewRequired').length,
    inReviewDocuments: items.filter((item) => item.repositoryStatus === 'InReview').length,
    rejectedDocuments: items.filter((item) => item.repositoryStatus === 'Rejected').length,
    completedDocuments: items.filter((item) => item.repositoryStatus === 'Completed').length,
    failedDocuments: items.filter((item) => item.repositoryStatus === 'Failed').length,
    averageConfidence: reported.length > 0 ? Math.round(percentTotal / reported.length) : 0,
    exportSummary: summarizeExports(items),
  };
}

export async function fetchDocumentRepositoryInbox(params: RepositoryInboxQueryParams): Promise<RepositoryInboxViewModel> {
  const query = new URLSearchParams();

  query.set('page', String(params.page));
  query.set('pageSize', String(params.pageSize));

  if (params.searchText?.trim()) {
    query.set('searchText', params.searchText.trim());
  }

  // The status filter is applied client-side on the full list so KPI counts always reflect every
  // document; a server-side status filter would zero the other KPI cards and can disagree with the grid.

  if (params.source && params.source !== 'All') {
    query.set('source', params.source);
  }

  if (params.documentType && params.documentType !== 'All') {
    query.set('documentType', params.documentType);
  }

  if (params.schemaName && params.schemaName !== 'All') {
    query.set('schemaName', params.schemaName);
  }

  if (params.confidenceBand && params.confidenceBand !== 'All') {
    query.set('confidenceBand', params.confidenceBand);
  }

  if (params.assignedReviewer && params.assignedReviewer !== 'All') {
    query.set('assignedReviewer', params.assignedReviewer);
  }

  if (params.sortBy) {
    query.set('sortBy', params.sortBy);
  }

  const endpoint = query.toString().length > 0
    ? `${API_ENDPOINTS.documents.repository}?${query.toString()}`
    : API_ENDPOINTS.documents.repository;

  const response = await requestJson<unknown>(endpoint);
  const payload = unwrapRepositoryPayload(response);
  const rawItems = extractItems(response) as DocumentRepositoryItemDto[];
  const allItems = rawItems.map(normalizeDocument);
  const normalizedItems = sortDocuments(filterDocuments(allItems, params), params.sortBy ?? 'receivedAtDesc');
  const serverPage = parseServerPage(payload, params.page, params.pageSize, normalizedItems.length);
  const hasServerPaging = Boolean(payload && typeof payload === 'object' && !Array.isArray(payload) && ('page' in (payload as object) || 'pageSize' in (payload as object) || 'total' in (payload as object) || 'totalItems' in (payload as object)));
  const pageItems = hasServerPaging ? normalizedItems : normalizedItems.slice((params.page - 1) * params.pageSize, (params.page - 1) * params.pageSize + params.pageSize);
  const totalItems = hasServerPaging ? serverPage.totalItems : normalizedItems.length;
  const pageCount = hasServerPaging ? serverPage.pageCount : Math.max(1, Math.ceil(totalItems / params.pageSize));
  const responseMetrics = payload && typeof payload === 'object' && !Array.isArray(payload)
    ? (payload as { metrics?: Partial<RepositoryInboxMetrics> }).metrics
    : undefined;
  const computedMetrics = buildMetrics(allItems);
  const filterOptions = buildRepositoryFilterOptions(allItems);

  return {
    items: pageItems,
    totalItems,
    page: hasServerPaging ? serverPage.page : params.page,
    pageSize: hasServerPaging ? serverPage.pageSize : params.pageSize,
    pageCount,
    // Counts come from the server. When it sends a metrics block, that block is used as a whole: mixing one
    // server figure with page-computed ones would make the cards disagree with each other. Only a server that
    // sends no metrics at all falls back to counting the loaded documents.
    metrics: responseMetrics ? mergeServerMetrics(responseMetrics, computedMetrics) : computedMetrics,
    filterOptions,
  };
}

/**
 * The Type, Schema and Source filter choices: the distinct values of all loaded documents (not only the current page or the
 * current filter), sorted, without blanks or the "missing" placeholder. Values are the ones the filters compare against.
 */
export function buildRepositoryFilterOptions(items: ReadonlyArray<Pick<RepositoryInboxDocument, 'documentType' | 'schemaName' | 'source'>>): RepositoryFilterOptions {
  const distinct = (values: Array<string | null | undefined>) => [...new Set(values
    .map((value) => (value ?? '').trim())
    .filter((value) => value.length > 0 && value !== MISSING_TEXT))]
    .sort((a, b) => a.localeCompare(b));
  return {
    documentTypes: distinct(items.map((item) => item.documentType)),
    schemaNames: distinct(items.map((item) => item.schemaName)),
    sources: distinct(items.map((item) => item.source)),
  };
}

/**
 * Server metrics win, field by field only for fields the server legitimately omits as zero. The cards that show a
 * workflow status (Processing, Review Required, In Review, Completed, Rejected, Failed) are taken from the server
 * block when it carries any status count; otherwise the page-computed set is used for all of them together.
 */
function mergeServerMetrics(server: Partial<RepositoryInboxMetrics>, computed: RepositoryInboxMetrics): RepositoryInboxMetrics {
  const STATUS_KEYS = ['processingDocuments', 'needsReviewDocuments', 'inReviewDocuments', 'completedDocuments', 'rejectedDocuments', 'failedDocuments'] as const;
  const serverHasStatusCounts = STATUS_KEYS.some((key) => typeof server[key] === 'number');
  const statusCounts = Object.fromEntries(STATUS_KEYS.map((key) => [
    key,
    serverHasStatusCounts ? (typeof server[key] === 'number' ? server[key] : 0) : computed[key],
  ])) as Pick<RepositoryInboxMetrics, (typeof STATUS_KEYS)[number]>;
  return {
    totalDocuments: server.totalDocuments ?? computed.totalDocuments,
    ...statusCounts,
    averageConfidence: server.averageConfidence ?? computed.averageConfidence,
    exportSummary: server.exportSummary ?? computed.exportSummary,
  };
}
