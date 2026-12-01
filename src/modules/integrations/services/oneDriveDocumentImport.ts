import { notifyDocumentRepositoryChanged } from '@/services/document.service';
import type { OneDriveFile } from './oneDriveCredentialService';

const IMPORTED_DOCUMENTS_KEY = 'onedrive_imported_documents';

export interface ImportedDocument {
  documentId: string;
  fileName: string;
  displayFileName?: string;
  documentType?: string;
  fileSignature?: string;
  status: 'Completed' | 'Queued' | 'Processing' | 'Failed' | 'Uploaded';
  documentStatus?: 'Completed' | 'Queued' | 'Processing' | 'Failed' | 'Uploaded';
  currentStage?: string;
  progress?: number;
  workflowStage?: string;
  confidence: number;
  source?: string;
  receivedAt?: string;
  updatedAt?: string;
  uploadedBy?: string;
  tenantId?: string;
}

export function registerFetchedDocuments(files: OneDriveFile[]): ImportedDocument[] {
  const receivedAt = new Date().toISOString();
  const imported = files.map((file) => ({
    documentId: file.localFolderId ? `${file.localFolderId}-${file.id}` : file.id,
    fileName: file.name,
    displayFileName: file.name,
    documentType: inferDocumentType(file.name),
    status: 'Uploaded',
    documentStatus: 'Uploaded',
    workflowStage: 'Document Registered',
    currentStage: 'Document Registered',
    confidence: 0,
    source: 'OneDrive',
    receivedAt,
    updatedAt: receivedAt,
    uploadedBy: 'OneDrive',
  })) as ImportedDocument[];

  const existing = readImportedDocuments().filter(
    (document) => !imported.some((item) => item.documentId === document.documentId),
  );

  localStorage.setItem(IMPORTED_DOCUMENTS_KEY, JSON.stringify([...imported, ...existing]));
  notifyDocumentRepositoryChanged();
  return imported;
}

export function readImportedDocuments(): ImportedDocument[] {
  try {
    const stored = localStorage.getItem(IMPORTED_DOCUMENTS_KEY);
    return stored ? JSON.parse(stored) as ImportedDocument[] : [];
  } catch {
    return [];
  }
}

function inferDocumentType(fileName: string): string {
  const normalized = fileName.toLowerCase();
  if (normalized.includes('invoice')) return 'Invoice';
  if (normalized.includes('receipt')) return 'Receipt';
  if (normalized.includes('claim')) return 'Claim';
  if (normalized.includes('contract')) return 'Contract';
  return 'Document';
}