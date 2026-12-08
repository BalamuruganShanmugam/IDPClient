// S-004R approve / reject actions (WP-CS004R-09). Client spec §14.4 (approve errors), §15 (rejection UX), §22.
// Gated on Review.Work + lock ownership. Terminal success -> refetch queue + stats + workspace.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { approveReview, rejectReview } from '../api/reviewApi';
import { ReviewApiError, newCorrelationId } from '../api/reviewHttpClient';
import { refreshAfterReviewOutcome } from './reviewCompletion';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { RootState } from '@/store';
import { isLockOwnedAndActive, reviewSessionActions } from '../store/reviewSessionSlice';
import type { ApproveReviewRequest, RejectReviewRequest } from '../types/review';

export type OutcomeAction =
  | { kind: 'approved' }
  | { kind: 'rejected'; requiresReExtraction: boolean }
  | { kind: 'validation'; fieldErrors: Array<{ field: string; message: string; code: string }>; unmatched: Array<{ field: string; message: string; code: string }>; detail?: string; ruleIssues?: Array<{ fieldName: string; ruleId: string; code: string; severity: string; message: string }> } // §14.4 422
  | { kind: 'conflict'; currentStatus?: string } // §14.4 409
  | { kind: 'lock-lost' } // §14.4 423
  | { kind: 'forbidden' } // §14.4 403
  | { kind: 'error'; message: string };

/** §14.4: map errors[].field 'fields[VendorName]' -> raw 'VendorName'. */
export function fieldNameFromProblemField(problemField: string): string {
  const m = problemField.match(/^fields\[(.+)\]$/);
  return m ? m[1] : problemField;
}

export function useReviewOutcome(reviewId: string | undefined) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const session = useAppSelector((state: RootState) => state.reviewSession);
  const canAct = isLockOwnedAndActive(session);

  // §20 + V1: a terminal outcome refreshes the workspace, queue, counts, stats, repository and dashboard together.
  const invalidate = async () => {
    if (!reviewId) return;
    await refreshAfterReviewOutcome(queryClient, reviewId);
  };

  const mapError = (error: unknown): OutcomeAction => {
    if (error instanceof ReviewApiError) {
      switch (error.status) {
        case 422: {
          // §14.4: dialog stays closed; map fields[X] to rows at the page level.
          const errs = error.problem?.errors ?? [];
          return {
            kind: 'validation',
            fieldErrors: errs.filter((e) => /^fields\[.+\]$/.test(e.field)),
            unmatched: errs.filter((e) => !/^fields\[.+\]$/.test(e.field)),
            detail: error.problem?.detail,
            ruleIssues: error.problem?.ruleIssues,
          };
        }
        case 409:
          return { kind: 'conflict', currentStatus: error.problem?.currentStatus };
        case 423:
          dispatch(reviewSessionActions.readOnly('expired'));
          return { kind: 'lock-lost' };
        case 403:
          dispatch(reviewSessionActions.readOnly('assigned-else'));
          return { kind: 'forbidden' };
        default:
          // Prefer the server's own explanation (ProblemDetails.detail) over the generic title.
          return { kind: 'error', message: error.problem?.detail || error.message };
      }
    }
    return { kind: 'error', message: error instanceof Error ? error.message : 'Unable to complete the action.' };
  };

  const approve = useMutation({
    mutationFn: async (request: ApproveReviewRequest) => {
      if (!reviewId) throw new Error('reviewId is required');
      return approveReview(reviewId, {
        ...request,
        correlationId: request.correlationId ?? newCorrelationId(),
      });
    },
    onSuccess: async () => {
      dispatch(reviewSessionActions.outcomeCompleted());
      await invalidate();
    },
  });

  const reject = useMutation({
    mutationFn: async (request: RejectReviewRequest) => {
      if (!reviewId) throw new Error('reviewId is required');
      return rejectReview(reviewId, {
        ...request,
        correlationId: request.correlationId ?? newCorrelationId(),
      });
    },
    onSuccess: async () => {
      dispatch(reviewSessionActions.outcomeCompleted());
      await invalidate();
    },
  });

  const submitApprove = async (request: ApproveReviewRequest): Promise<OutcomeAction | null> => {
    if (!canAct) return null;
    try {
      await approve.mutateAsync(request);
      return { kind: 'approved' };
    } catch (error) {
      return mapError(error);
    }
  };

  const submitReject = async (request: RejectReviewRequest): Promise<OutcomeAction | null> => {
    if (!canAct) return null;
    try {
      await reject.mutateAsync(request);
      return { kind: 'rejected', requiresReExtraction: request.requiresReExtraction };
    } catch (error) {
      return mapError(error);
    }
  };

  return {
    canAct,
    submitting: approve.isPending || reject.isPending,
    submitApprove,
    submitReject,
  };
}