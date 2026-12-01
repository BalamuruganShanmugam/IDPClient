import { readAuthToken } from '@/services/httpBase';
import { buildApiUrl } from '@/services/apiRoutes';
import type { ReviewWorkspaceDocumentContentDto } from '../models';

type RecordLike = Record<string, unknown>;

function asRecord(value: unknown): RecordLike | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as RecordLike : undefined;
}

function asString(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function asBoolean(value: unknown, fallback = false) {
  return typeof value === 'boolean' ? value : fallback;
}

export async function getDocumentContent(documentId: string): Promise<ReviewWorkspaceDocumentContentDto> {
  const response = await fetch(buildApiUrl(`/api/v1/documents/${documentId}/content`), {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Unable to load document content (${response.status})`);
  }

  const payload = asRecord(await response.json());

  return {
    documentId: asString(payload?.documentId, documentId),
    documentName: asString(payload?.documentName, ''),
    contentType: asString(payload?.contentType, 'application/pdf'),
    documentAvailable: asBoolean(payload?.documentAvailable, true),
  };
}

/**
 * S-004R (Lock A1): optional `sourceUrl` — when present, loads the PDF bytes from
 * the review workspace `viewer.documentUrl` instead of the legacy `/file` route.
 * Absent → legacy behavior, byte-for-byte unchanged.
 */
export async function loadDocument(documentId: string, sourceUrl?: string): Promise<Blob> {
  // Server returns a relative `viewer.documentUrl`; resolve it against the API base so the
  // request does not hit the SPA origin (the cause of "Viewer load failed").
  // `/content` returns JSON metadata, not bytes; the binary stream is served by `/file`.
  const fileSource = sourceUrl?.replace(/\/documents\/([^/?#]+)\/content(?=$|[?#])/i, '/documents/$1/file');
  const url = fileSource
    ? (/^https?:\/\//i.test(fileSource) ? fileSource : buildApiUrl(fileSource))
    : buildApiUrl(`/api/v1/documents/${documentId}/file`);

  const token = readAuthToken();

  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (!response.ok) {
    throw new Error('Unable to load document');
  }

  return response.blob();
}
