import { delay } from './api.service';
import { requestJson, isServerApiConfigured } from './apiClient';
import { API_ENDPOINTS, buildApiUrl } from './apiRoutes';
import { authorizationHeader } from './httpBase';
import { mockDocuments, mockOcrResult, mockExtractionResult, mockClassificationResult, mockValidationResult, mockWorkflowApproval, mockProcessingStages, setMockDocuments } from './mockData';
import type { DocumentWorkspaceDto } from '@/features/documents/models';
import type { MockDocument } from './mockData';
import { flattenWorkspacePayload } from './workspacePayload';
import { resolveReceivedAt } from '@/modules/document-repository/documentFields';
import { reportDocumentStatuses } from './liveDocumentActivity';

const repositoryListeners = new Set<() => void>();

export function subscribeToDocumentRepositoryChanges(listener: () => void) {
  repositoryListeners.add(listener);

  return () => {
    repositoryListeners.delete(listener);
  };
}

export function notifyDocumentRepositoryChanged() {
  repositoryListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Keep downstream refresh isolated from listener failures.
    }
  });
}

function extractDocumentList(response: unknown) {
  if (Array.isArray(response)) {
    return response;
  }

  if (response && typeof response === 'object') {
    const payload = response as {
      data?: unknown;
      items?: unknown;
    };

    if (Array.isArray(payload.data)) {
      return payload.data;
    }

    if (Array.isArray(payload.items)) {
      return payload.items;
    }
  }

  return mockDocuments;
}

export async function getDashboardDocuments() {
  const imported = readOneDriveImports();
  if (isServerApiConfigured()) {
    const response = await requestJson<unknown>(API_ENDPOINTS.documents.list);
    const documents = extractDocumentList(response) as typeof mockDocuments;
    const merged = [...imported, ...documents.filter((document) => document.source !== 'OneDrive')];
    setMockDocuments(merged);
    reportDocumentStatuses(merged);
    return merged;
  }

  return delay([...imported, ...mockDocuments.filter((document) => document.source !== 'OneDrive')]);
}

function readOneDriveImports() {
  if (typeof localStorage === 'undefined') {
    return [];
  }

  try {
    const stored = localStorage.getItem('onedrive_imported_documents');
    return stored ? JSON.parse(stored) as typeof mockDocuments : [];
  } catch {
    return [];
  }
}

function extractWorkspaceDocument(response: unknown) {
  if (response && typeof response === 'object' && !Array.isArray(response)) {
    const payload = response as Record<string, unknown>;
    return (payload.data ?? payload.item ?? payload) as unknown;
  }

  return response;
}

function mapMockDocumentToWorkspace(document: MockDocument, documentId?: string): DocumentWorkspaceDto {
  const displayFileName = document.displayFileName ?? document.fileName;
  const documentStatus = document.documentStatus ?? document.status;
  const currentStage = document.currentStage ?? document.workflowStage ?? 'Document Registered';
  const receivedAt = document.receivedAt ?? '2026-10-11T09:30:00.000Z';
  const resolvedDocumentId = documentId ?? document.documentId;
  
  // Construct URLs for mock documents
  const documentUrl = buildDocumentDownloadUrl(resolvedDocumentId);
  const previewUrl = documentUrl;

  return {
    documentId: resolvedDocumentId,
    displayFileName,
    documentType: document.documentType ?? 'Document',
    documentStatus,
    currentStage,
    progress: typeof document.progress === 'number' ? document.progress : 0,
    status: documentStatus,
    workflowStage: currentStage,
    confidence: document.confidence,
    source: document.source ?? 'Upload',
    receivedAt,
    uploadedBy: document.uploadedBy ?? 'System',
    tenantId: document.tenantId ?? 'tenant-unknown',
    updatedAt: document.updatedAt ?? receivedAt,
    fileSignature: document.fileSignature,
    uploadedAt: receivedAt,
    pageCount: 1,
    previewUrl,
    documentUrl,
  };
}

function buildDocumentDownloadUrl(documentId: string): string {
  return buildApiUrl(`/api/v1/documents/${documentId}/download`);
}

export async function getDocumentWorkspace(documentId: string): Promise<DocumentWorkspaceDto | null> {
  if (isServerApiConfigured()) {
    const response = await requestJson<unknown>(API_ENDPOINTS.documents.workspace(documentId));
    const payload = extractWorkspaceDocument(response);

    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      const document = flattenWorkspacePayload(payload) as Partial<DocumentWorkspaceDto> & { documentId?: string };
      const documentStatus = document.documentStatus ?? 'Uploaded';
      const currentStage = document.currentStage ?? 'Document Registered';
      const receivedAt = resolveReceivedAt(document) ?? new Date().toISOString();
      const resolvedDocumentId = document.documentId ?? documentId;
      
      // If the API doesn't provide URLs, construct them from the documentId
      const documentUrl = document.documentUrl ?? buildDocumentDownloadUrl(resolvedDocumentId);
      const previewUrl = document.previewUrl ?? documentUrl;

      return {
        documentId: resolvedDocumentId,
        displayFileName: document.displayFileName ?? `${documentId}.pdf`,
        documentType: document.documentType ?? 'Document',
        documentStatus,
        currentStage,
        progress: typeof document.progress === 'number' ? document.progress : 0,
        status: documentStatus,
        workflowStage: currentStage,
        confidence: typeof document.confidence === 'number' ? document.confidence : undefined,
        classificationConfidence: document.classificationConfidence,
        schemaName: document.schemaName,
        schemaVersion: document.schemaVersion,
        source: document.source ?? 'Upload',
        receivedAt,
        uploadedBy: document.uploadedBy ?? 'System',
        tenantId: document.tenantId ?? 'tenant-unknown',
        updatedAt: document.updatedAt ?? receivedAt,
        fileSignature: document.fileSignature,
        uploadedAt: document.uploadedAt ?? receivedAt,
        pageCount: document.pageCount ?? 1,
        previewUrl,
        documentUrl,
      };
    }

    return null;
  }

  const documents = await getDashboardDocuments();
  const document = documents.find((item) => item.documentId === documentId);

  return document ? mapMockDocumentToWorkspace(document, documentId) : null;
}

export async function getOcrResult() {
  if (isServerApiConfigured()) {
    return requestJson<typeof mockOcrResult>(API_ENDPOINTS.processing.ocr);
  }

  return delay(mockOcrResult);
}

export async function getExtractionResult() {
  if (isServerApiConfigured()) {
    return requestJson<typeof mockExtractionResult>(API_ENDPOINTS.processing.extraction);
  }

  return delay(mockExtractionResult);
}

export async function getClassificationResult() {
  if (isServerApiConfigured()) {
    return requestJson<typeof mockClassificationResult>(API_ENDPOINTS.processing.classification);
  }

  return delay(mockClassificationResult);
}

export async function getValidationResult() {
  if (isServerApiConfigured()) {
    return requestJson<typeof mockValidationResult>(API_ENDPOINTS.review.validation);
  }

  return delay(mockValidationResult);
}

export async function getWorkflowApprovalState() {
  if (isServerApiConfigured()) {
    return requestJson<typeof mockWorkflowApproval>(API_ENDPOINTS.review.approvals);
  }

  return delay(mockWorkflowApproval);
}

export async function getProcessingStages() {
  if (isServerApiConfigured()) {
    return requestJson<typeof mockProcessingStages>(API_ENDPOINTS.processing.stages);
  }

  return delay(mockProcessingStages);
}

export async function refreshDocumentRepository() {
  const documents = await getDashboardDocuments();
  notifyDocumentRepositoryChanged();
  return documents;
}

function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star) {
    try { return decodeURIComponent(star[1].trim().replace(/^"|"$/g, '')); } catch { /* fall through */ }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : null;
}

/** Downloads the original file through the existing download endpoint as an authenticated blob (no new tab). */
async function downloadDocument(documentId: string, fallbackFileName: string): Promise<void> {
  // Attempt standard fetch first (same-origin / configured CORS).
  // If CORS rejects credentials: 'include' because Access-Control-Allow-Credentials is not 'true',
  // fall back to omitting credentials with token/headers, or direct blob fetch.
  let response: Response;
  try {
    response = await fetch(buildDocumentDownloadUrl(documentId), { headers: authorizationHeader() });
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Download request failed');
  }
  if (!response.ok) {
    throw new Error(`Download failed with status ${response.status}`);
  }
  const fileName = filenameFromDisposition(response.headers.get('Content-Disposition')) ?? fallbackFileName;
  const objectUrl = URL.createObjectURL(await response.blob());
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function completeDocument(documentId: string): Promise<void> {
  if (isServerApiConfigured()) {
    await requestJson<void>(API_ENDPOINTS.documents.complete(documentId), { method: 'POST' });
  }
  // For mock mode, we don't need to do anything
}

export async function requestReview(documentId: string): Promise<void> {
  if (isServerApiConfigured()) {
    await requestJson<void>(API_ENDPOINTS.documents.requestReview(documentId), { method: 'POST' });
  }
  // For mock mode, we don't need to do anything
}

/** Documents queued for reprocessing, and those skipped with the reason (approved, archived, already processing). */
export type ReprocessResult = { queued: string[]; skipped: { documentId: string; reason: string }[] };

/** A group of documents on the Documents list's Reprocess menu, across all pages. */
export type ReprocessScope = 'unclassified' | 'failed' | 'notApproved';

/** Which documents to reprocess: chosen documents, or a whole group. */
export type ReprocessTarget = { documentIds: string[] } | { scope: ReprocessScope };

/** How many documents a Reprocess menu group would reprocess now. */
export async function getReprocessCandidateCount(scope: ReprocessScope): Promise<number> {
  const result = await requestJson<{ count?: number }>(API_ENDPOINTS.documents.reprocessCandidates(scope));
  return result?.count ?? 0;
}

/**
 * Reprocesses documents that are not approved (POST documents/reprocess). By default they are classified again against the current
 * schemas from the saved extraction (no OCR); reextract also runs OCR and extraction again.
 */
export async function reprocessDocuments(target: ReprocessTarget, reextract: boolean): Promise<ReprocessResult> {
  const result = await requestJson<ReprocessResult>(API_ENDPOINTS.documents.reprocess, { method: 'POST', body: JSON.stringify({ ...target, reextract }) });
  const outcome = { queued: result?.queued ?? [], skipped: result?.skipped ?? [] };
  // The status lists follow the documents through Processing back to review without a reload.
  if (outcome.queued.length > 0) notifyDocumentRepositoryChanged();
  return outcome;
}


/** "Export Data" formats: the document's data shaped like its schema, without any destination field mapping. */
export type DocumentExportFormat = 'json' | 'xml' | 'csv' | 'xlsx';

/** Downloads the document's data in one format (GET documents/{id}/export/{format}). */
async function exportDocumentData(documentId: string, format: DocumentExportFormat, fallbackBaseName: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(buildApiUrl(`/api/v1/documents/${documentId}/export/${format}`), { headers: authorizationHeader() });
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Export request failed');
  }
  if (response.status === 404) throw new Error('This document has no data to export yet.');
  if (!response.ok) throw new Error(`Export failed with status ${response.status}`);
  const fileName = filenameFromDisposition(response.headers.get('Content-Disposition')) ?? `${fallbackBaseName}.${format}`;
  const objectUrl = URL.createObjectURL(await response.blob());
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const RepositoryApi = { downloadDocument, exportDocumentData, completeDocument, requestReview };
