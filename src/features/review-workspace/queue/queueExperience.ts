// S-004R-HARDENING-01 Phase 7: Review Queue modernization model.
// Statistics cards, command bar (incl. Bulk Assign placeholder), search/filter fields,
// grid columns, row actions, empty state — presentation spec for the queue page.

import type { ReviewStatusName } from '../status/statusRegistry';
import { REVIEW_STATUS_LABELS } from '../status/statusRegistry';

export type QueueStatsCards = {
  NeedsReview: number;
  InReview: number;
  Approved: number;
  Rejected: number;
  MyReviews: number;
};

export const QUEUE_STAT_CARD_DEFS: Array<{ key: keyof QueueStatsCards; label: string }> = [
  { key: 'NeedsReview', label: REVIEW_STATUS_LABELS.NeedsReview },
  { key: 'InReview', label: REVIEW_STATUS_LABELS.InReview },
  { key: 'Approved', label: REVIEW_STATUS_LABELS.Approved },
  { key: 'Rejected', label: REVIEW_STATUS_LABELS.Rejected },
  { key: 'MyReviews', label: 'My Reviews' },
];

export type QueueCommand =
  | 'Refresh' | 'Export' | 'MyQueue' | 'ClearFilters'
  /** Phase 6 future placeholders: visible-disabled until bulk actions land (DEP-001 phase 2). */
  | 'BulkAssign' | 'BulkApprove';

export const QUEUE_COMMAND_LABELS: Record<QueueCommand, string> = {
  Refresh: 'Refresh',
  Export: 'Export',
  MyQueue: 'My Queue',
  ClearFilters: 'Clear Filters',
  BulkAssign: 'Bulk Assign',
  BulkApprove: 'Bulk Approve',
};

/** Future placeholders (visible, disabled) until bulk actions land (Reviewer Directory API, DEP-001). */
export const QUEUE_FUTURE_COMMANDS: readonly QueueCommand[] = ['BulkAssign', 'BulkApprove'];

/** Statistics-card trend placeholder (P6): reserved slot, no data yet. */
export const QUEUE_STAT_CARD_TREND_PLACEHOLDER = '—';

/** Loading states (P6): skeleton surfaces while the queue/stats fetch. */
export const QUEUE_LOADING_STATE = {
  skeletonCards: true,
  skeletonTable: true,
  label: 'Loading review queue…',
} as const;

export const QUEUE_SEARCH_FIELDS = ['Document Name', 'Review Identifier', 'Assignee'] as const;

export const QUEUE_FILTER_DEFS = ['Status', 'Confidence', 'Assignee', 'Date Range'] as const;

export const QUEUE_GRID_COLUMNS = [
  'Document', 'Review ID', 'Reason', 'Issues', 'Classification Confidence', 'Status', 'Lock', 'Assignee', 'Updated', 'Actions',
] as const;

export type QueueRowAction = 'Review' | 'Assign' | 'ViewAudit';
export const QUEUE_ROW_ACTIONS: Array<{ key: QueueRowAction; label: string; requires: string }> = [
  { key: 'Review', label: 'Review', requires: 'Review.Read' },
  { key: 'Assign', label: 'Assign', requires: 'Review.Assign' },
  { key: 'ViewAudit', label: 'View Audit', requires: 'Review.Audit.Read' },
];

export const QUEUE_EMPTY_STATE =
  'No reviews available. Review records appear when documents enter review state.';

export const QUEUE_HEADER_SUBTITLE =
  'Documents awaiting review and validation';
export type QueueEmptyChip = 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected' | 'MyWork';

/** Empty-state copy per queue filter, so an empty Approved/Rejected tab never reads like a review backlog. */
export const QUEUE_EMPTY_MESSAGES: Record<QueueEmptyChip, { title: string; description: string }> = {
  NeedsReview: { title: 'No documents currently require review.', description: 'All review items have been processed or assigned.' },
  InReview: { title: 'No documents are currently in review.', description: 'Documents appear here once a reviewer starts working on them.' },
  Approved: { title: 'No completed documents yet.', description: 'Documents appear here after a reviewer approves them.' },
  Rejected: { title: 'No rejected documents.', description: 'Documents appear here after a reviewer rejects them.' },
  MyWork: { title: 'No documents are assigned to you.', description: 'Documents you claim or that are assigned to you will appear here.' },
};

export const QUEUE_EMPTY_SEARCH_MESSAGE = {
  title: 'No matching reviews found.',
  description: 'Try a different search term or clear the search.',
};
