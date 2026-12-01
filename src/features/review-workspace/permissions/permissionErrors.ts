// S-004R 403 handling (WP-CS004R-04). §14.3: 403 -> "You do not have permission to {action}."
// ProblemDetails parser is in api/reviewHttpClient; this maps the permission failure UX copy.

import { ReviewApiError } from '../api/reviewHttpClient';

const ACTION_COPY: Record<string, string> = {
  viewQueue: 'view the review queue',
  openWorkspace: 'open this review',
  lock: 'lock this review',
  draft: 'save a draft',
  approve: 'approve this review',
  reject: 'reject this review',
  assign: 'assign reviewers',
  reassign: 'reassign this review',
  audit: 'view the audit history',
  unlock: 'unlock this review',
};

/** 403 -> user-facing message with the action named; other statuses pass through as-is. */
export function toPermissionMessage(error: unknown, action?: keyof typeof ACTION_COPY): string {
  const status = error instanceof ReviewApiError ? error.status
    : (typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: unknown }).status) : undefined);
  if (status === 403) {
    const what = (action && ACTION_COPY[action]) ?? 'perform this action';
    return `You do not have permission to ${what}.`;
  }
  return error instanceof Error ? error.message : 'Unable to complete the request.';
}