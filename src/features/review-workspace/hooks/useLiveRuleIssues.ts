// Re-runs the schema's rules on the server while the reviewer edits, so a fixed value clears its issue and a new
// failure shows before approval. The server is the only rule engine; nothing is saved.

import { useEffect, useState } from 'react';
import { validateReview } from '../api/reviewApi';
import type { ReviewValidationIssue } from '../types/review';

export const LIVE_VALIDATION_DELAY_MS = 400;

/** Issues for the unsaved values, or null while there are none (the workspace's own issues apply then). */
export function useLiveRuleIssues(reviewId: string | undefined, draftValues: Record<string, string | null>, enabled: boolean): ReviewValidationIssue[] | null {
  const [issues, setIssues] = useState<ReviewValidationIssue[] | null>(null);
  const key = JSON.stringify(draftValues);

  useEffect(() => {
    const changes = Object.entries(JSON.parse(key) as Record<string, string | null>).map(([fieldId, fieldValue]) => ({ fieldId, fieldValue }));
    if (!reviewId || !enabled || changes.length === 0) { setIssues(null); return undefined; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      validateReview(reviewId, changes, controller.signal)
        .then((res) => setIssues(res.data?.issues ?? []))
        // A failed check keeps the last result; approval re-checks on the server regardless.
        .catch(() => undefined);
    }, LIVE_VALIDATION_DELAY_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [reviewId, key, enabled]);

  return issues;
}
