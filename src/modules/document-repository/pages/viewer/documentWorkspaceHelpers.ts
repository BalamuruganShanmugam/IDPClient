import { useState } from 'react';
import type { DocumentWorkspaceDto } from '@/features/documents/models';
import { RepositoryApi } from '@/services/document.service';

/**
 * Unique, deterministic id per extraction field. Repeated fields (line items: Description, Qty, Amount) share
 * name, page and source, so the legacy `name-page-source` key alone collides. The first occurrence keeps the legacy
 * key; later ones get a `-<n>` suffix by response order.
 */
export function buildUniqueFieldIds(fields: ReadonlyArray<{ fieldName: string; pageNumber: number; source: string }>): string[] {
  const seen = new Map<string, number>();
  return fields.map((field) => {
    const base = `${field.fieldName}-${field.pageNumber}-${field.source}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  });
}

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(value?: string) {
  if (!value) {
    return 'Unavailable';
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : dateFormatter.format(parsed);
}

const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Never show a raw user id: "You" for the signed-in user, nothing for an unresolved id. */
export function uploaderLabel(uploadedBy: string | undefined, currentUserId?: string, currentUserName?: string) {
  if (!uploadedBy) return undefined;
  if (currentUserId && uploadedBy === currentUserId) return `Uploaded by ${currentUserName ? `${currentUserName} (you)` : 'you'}`;
  return GUID_PATTERN.test(uploadedBy) ? undefined : `Uploaded by ${uploadedBy}`;
}

export function normalizeWorkspaceDocument(document: DocumentWorkspaceDto | null | undefined, documentId: string): DocumentWorkspaceDto | null {
  if (!document) {
    return null;
  }

  const displayFileName = document.displayFileName ?? (document as { documentName?: string }).documentName ?? `${documentId}.pdf`;
  const pageCount = typeof document.pageCount === 'number' ? document.pageCount : 1;

  return {
    ...document,
    documentId: document.documentId ?? documentId,
    displayFileName,
    documentType: document.documentType ?? 'Document',
    documentStatus: document.documentStatus ?? 'Uploaded',
    currentStage: document.currentStage ?? 'Document Registered',
    progress: typeof document.progress === 'number' ? document.progress : 0,
    confidence: typeof document.confidence === 'number' ? document.confidence : undefined,
    source: document.source ?? 'Upload',
    receivedAt: document.receivedAt ?? document.uploadedAt ?? new Date().toISOString(),
    uploadedBy: document.uploadedBy ?? 'System',
    tenantId: document.tenantId ?? 'tenant-unknown',
    updatedAt: document.updatedAt ?? document.receivedAt ?? new Date().toISOString(),
    pageCount,
    previewUrl: document.previewUrl ?? document.documentUrl,
    documentUrl: document.documentUrl ?? document.previewUrl,
    uploadedAt: document.uploadedAt ?? document.receivedAt,
  };
}

export function downloadFile(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function useDocumentDownload(documentId: string | undefined, fileName: string) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const download = async () => {
    if (!documentId || downloading) return;
    setDownloading(true);
    setError(null);
    try {
      await RepositoryApi.downloadDocument(documentId, fileName);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };
  return { downloading, error, download };
}

