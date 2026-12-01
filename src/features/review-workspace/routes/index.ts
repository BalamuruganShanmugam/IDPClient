export const reviewWorkspaceRoutePaths = {
  reviewWorkspace: '/documents/:documentId/review',
} as const;

export function buildReviewWorkspaceRoute(documentId: string) {
  return `/documents/${documentId}/review`;
}
