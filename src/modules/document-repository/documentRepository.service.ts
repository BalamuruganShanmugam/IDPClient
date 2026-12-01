import { requestJson, isServerApiConfigured } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { addMockDocument, mockDocuments, setMockDocuments } from '@/services/mockData';
import { getDashboardDocuments, notifyDocumentRepositoryChanged, refreshDocumentRepository, subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import type { MockDocument } from '@/services/mockData';
import type { RepositoryDocument } from './types';

import { formatDocumentType } from '@/shared/metadata';

function formatDate(value: string | undefined, fallback: string) {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleString();
}

function inferDocumentProgress(documentStatus: RepositoryDocument['documentStatus'], workflowStage: RepositoryDocument['workflowStage']) {
  switch (documentStatus) {
    case 'Completed':
      return 100;
    case 'Failed':
      return 82;
    case 'Processing':
      switch (workflowStage) {
        case 'OCR':
          return 35;
        case 'Extraction Result':
          return 55;
        case 'Classification Result':
          return 65;
        case 'Validation Result':
          return 80;
        case 'Review Workbench':
          return 90;
        case 'Workflow / Approval':
          return 96;
        default:
          return 40;
      }
    case 'Queued':
      return 10;
    case 'Uploaded':
    default:
      return 5;
  }
}

function unwrapRepositoryDocuments(response: unknown) {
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

  return [];
}

export function mapRepositoryDocument(document: MockDocument): RepositoryDocument {
  const displayFileName = document.displayFileName ?? document.fileName;
  const source = document.source ?? 'Upload';
  const receivedAt = document.receivedAt ?? '2026-10-11T09:30:00.000Z';
  const updatedAt = document.updatedAt ?? document.receivedAt ?? receivedAt;
  const uploadedBy = document.uploadedBy ?? 'John';
  const tenantId = document.tenantId ?? '11111111-1111-1111-1111-111111111111';
  const documentStatus = document.documentStatus ?? document.status ?? 'Uploaded';
  const currentStage = document.currentStage ?? document.workflowStage ?? 'Document Registered';
  const progress = typeof document.progress === 'number' ? document.progress : inferDocumentProgress(documentStatus, currentStage);

  return {
    documentId: document.documentId,
    displayFileName,
    documentType: formatDocumentType(document.documentType),
    documentStatus,
    currentStage,
    progress,
    status: documentStatus,
    workflowStage: currentStage,
    confidence: document.confidence,
    source,
    receivedAt: formatDate(document.receivedAt, receivedAt),
    uploadedBy,
    tenantId,
    updatedAt: formatDate(document.updatedAt ?? document.receivedAt, updatedAt),
    fileSignature: document.fileSignature,
  };
}

export async function fetchRepositoryDocuments() {
  if (isServerApiConfigured()) {
    const response = await requestJson<unknown>(API_ENDPOINTS.documents.list);
    const documents = unwrapRepositoryDocuments(response) as MockDocument[];
    return documents.map(mapRepositoryDocument);
  }

  const documents = await getDashboardDocuments();
  return documents.map(mapRepositoryDocument);
}

export async function fetchRepositoryDocument(documentId: string) {
  const documents = await fetchRepositoryDocuments();
  return documents.find((document) => document.documentId === documentId) ?? null;
}

export async function createRepositoryMockDocument(document: MockDocument) {
  addMockDocument(document);
  await refreshDocumentRepository();
  return mapRepositoryDocument(document);
}

export async function deleteRepositoryDocument(documentId: string) {
  const documents = mockDocuments.filter((document) => document.documentId !== documentId);
  setMockDocuments(documents);
  notifyDocumentRepositoryChanged();
  return documents.map(mapRepositoryDocument);
}

export function onRepositoryRefresh(listener: () => void) {
  return subscribeToDocumentRepositoryChanges(listener);
}
