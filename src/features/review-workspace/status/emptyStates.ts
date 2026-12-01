// S-004R Phase 4: enterprise empty-state copy (processing + review queue).
// Display text only; never system enum values (Phase 1 rule).

export const PROCESSING_EMPTY_STATE =
  'Document is still processing. Review will become available once extraction and validation complete.';

export const REVIEW_QUEUE_EMPTY_STATE =
  'No review work items available. Review records appear here after documents enter review state.';

export function processingEmptyState(status: string): string | null {
  return status === 'Processing' || status === 'Queued' ? PROCESSING_EMPTY_STATE : null;
}