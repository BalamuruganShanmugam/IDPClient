import { getReviewQueue, getReviewWorkspace } from './reviewApi';

/**
 * Finds the review id for a document (the enterprise review workspace is addressed by review id, not document id).
 * The queue API has no documentId filter, so search by document name and confirm each candidate through the
 * review workspace, so a same-named file can never open the wrong review. Returns null when none exists.
 */
export async function resolveReviewIdForDocument(documentId: string, documentName: string, signal?: AbortSignal): Promise<string | null> {
  const queue = await getReviewQueue({ page: 1, pageSize: 25, search: documentName, sortBy: 'updatedAt', sortDirection: 'desc' }, signal);
  const candidates = queue.data.items ?? [];
  for (const item of candidates) {
    const direct = (item as { documentId?: string }).documentId;
    if (direct) {
      if (direct === documentId) return item.reviewId;
      continue;
    }
    if (item.documentName && item.documentName !== documentName) continue;
    try {
      const workspace = await getReviewWorkspace(item.reviewId, signal);
      if (workspace.data.review.documentId === documentId) return item.reviewId;
    } catch {
      // Unreadable candidate (permission/lock): keep looking.
    }
  }
  return null;
}
