export const documentRepositoryRoutePaths = {
  repository: '/documents/repository',
  documentWorkspace: '/documents/:documentId',
  documentViewer: '/documents/:documentId/viewer',
  documentStatus: '/documents/:documentId/status',
  classification: '/documents/:documentId/classification',
  extraction: '/documents/:documentId/extraction',
  review: '/documents/:documentId/review',
  audit: '/documents/:documentId/audit',
  reviewWorkbench: '/review/workbench/:documentId',
} as const;

export function buildDocumentWorkspaceRoute(documentId: string) {
  return `/documents/${documentId}`;
}

export function buildDocumentViewerRoute(documentId: string) {
  return `/documents/${documentId}/viewer`;
}

export function buildDocumentStatusRoute(documentId: string) {
  return `/documents/${documentId}/status`;
}

export function buildDocumentClassificationRoute(documentId: string) {
  return `/documents/${documentId}/classification`;
}

export function buildDocumentExtractionRoute(documentId: string) {
  return `/documents/${documentId}/extraction`;
}

export function buildDocumentReviewRoute(documentId: string) {
  return `/documents/${documentId}/review`;
}

export function buildDocumentAuditRoute(documentId: string) {
  return `/documents/${documentId}/audit`;
}
