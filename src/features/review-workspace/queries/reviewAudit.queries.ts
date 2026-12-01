// S-004R audit query (WP-CS004R-11). §10.2: page/pageSize/eventType/fieldId; ascending server order.
// Lock P7: tolerant of absent hasMore/totalCount (audit paging fields not yet server-confirmed).

import { useQuery } from '@tanstack/react-query';
import { getReviewAudit } from '../api/reviewApi';
import { reviewQueryKeys } from './reviewWorkspaceView.queries';
import type { ReviewAuditEntry } from '../types/review';

export type AuditPage = {
  items: ReviewAuditEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

export const AUDIT_PAGE_SIZE = 25; // §10.2 timeline page size
export const AUDIT_EXPORT_PAGE_SIZE = 100; // §10.5 export page size

export function useReviewAuditQuery(
  reviewId: string | undefined,
  { page = 1, eventType, fieldId }: { page?: number; eventType?: string; fieldId?: string } = {},
) {
  return useQuery<AuditPage, Error>({
    queryKey: [...(reviewId ? reviewQueryKeys.audit(reviewId) : (['reviews'] as const)), page, eventType ?? null, fieldId ?? null],
    queryFn: async ({ signal }) => {
      if (!reviewId) throw new Error('reviewId is required');
      const res = await getReviewAudit(reviewId, { page, pageSize: AUDIT_PAGE_SIZE, eventType, fieldId }, signal);
      const data = res.data as Partial<AuditPage>;
      return {
        items: data.items ?? [],
        totalCount: data.totalCount ?? data.items?.length ?? 0,
        page: data.page ?? page,
        pageSize: data.pageSize ?? AUDIT_PAGE_SIZE,
        // Lock P7 tolerance: absent hasMore derives from items length.
        hasMore: typeof data.hasMore === 'boolean' ? data.hasMore : (data.items?.length ?? 0) === AUDIT_PAGE_SIZE,
      };
    },
    enabled: Boolean(reviewId),
    staleTime: 0,
  });
}