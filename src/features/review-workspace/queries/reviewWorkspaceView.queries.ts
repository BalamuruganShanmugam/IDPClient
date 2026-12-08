// S-004R review workspace queries (WP-CS004R-06). Review-mode data flow:
// getReviewWorkspace (WP-02 API) -> view models -> session slice. Legacy document-mode
// queries (useReviewWorkspaceQuery/useDocumentContentQuery) are PROTECTED and unchanged.

import { useQuery } from '@tanstack/react-query';
import { getReviewWorkspace } from '../api/reviewApi';
import { toExtractionFieldViewModel } from '../mappers/reviewMappers';
import type { ReviewSchemaNode, ReviewValidationIssue, ReviewWorkspaceResponse } from '../types/review';

export const reviewQueryKeys = {
  workspace: (reviewId: string) => ['reviews', reviewId, 'workspace'] as const,
  stats: () => ['reviews', 'stats'] as const,
  audit: (reviewId: string) => ['reviews', reviewId, 'audit'] as const,
};

export type ReviewWorkspaceViewData = {
  review: ReviewWorkspaceResponse['review'];
  summary: ReviewWorkspaceResponse['summary'];
  viewer: ReviewWorkspaceResponse['viewer'];
  fields: ReturnType<typeof toExtractionFieldViewModel>[];
  rowVersion: string;
  /** Schema structure for the data form; empty when the server sends none. */
  structure: ReviewSchemaNode[];
  /** Rule errors to list under the data form. */
  issues: ReviewValidationIssue[];
  /** Schema setting: mark the fields that fail a rule. */
  highlightFailedFields: boolean;
  /** REQ-2: the pinned package version, when the server sends it. */
  packageVersion: string | null;
};

export function useReviewWorkspaceViewQuery(reviewId?: string) {
  return useQuery<ReviewWorkspaceViewData, Error>({
    queryKey: reviewId ? reviewQueryKeys.workspace(reviewId) : ['reviews', 'missing'] as const,
    queryFn: async ({ signal }) => {
      if (!reviewId) throw new Error('reviewId is required');
      const res = await getReviewWorkspace(reviewId, signal);
      return {
        review: res.data.review,
        summary: res.data.summary,
        viewer: res.data.viewer,
        fields: res.data.fields.map((field) => toExtractionFieldViewModel(field)),
        rowVersion: res.etag ?? res.data.review.rowVersion,
        structure: res.data.structure ?? [],
        issues: res.data.validation?.issues ?? [],
        highlightFailedFields: res.data.validation?.highlightFailedFields ?? true,
        packageVersion: res.data.packageVersion ?? null,
      };
    },
    enabled: Boolean(reviewId),
    staleTime: 0,
  });
}