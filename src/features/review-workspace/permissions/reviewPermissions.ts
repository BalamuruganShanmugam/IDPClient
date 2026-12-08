// S-004R review permissions (WP-CS004R-04). Client spec §9.4/§13.
// Six permissions from the server spec v2.0:
//   Review.Read, Review.Work, Review.Assign, Review.Manage, Review.Audit.Read, Review.ForceUnlock
// Lock: authSlice gains an OPTIONAL `permissions: string[]` — additive only, default [].
//       A user with no permissions array sees legacy behavior (no review controls gated on it).

export const REVIEW_PERMISSIONS = [
  'Review.Read',
  'Review.Work',
  'Review.Assign',
  'Review.Manage',
  'Review.Audit.Read',
  'Review.ForceUnlock',
  'Review.Override',
] as const;

export type ReviewPermission = (typeof REVIEW_PERMISSIONS)[number];

export const hasPermission = (
  permissions: string[] | undefined,
  permission: ReviewPermission,
): boolean => Array.isArray(permissions) && permissions.includes(permission);

/** All permissions needed to act on a locked-but-ownable review (§9.4 manager override). */
export const REVIEW_WORK_ACTIONS: Record<string, ReviewPermission> = {
  viewQueue: 'Review.Read',
  openWorkspace: 'Review.Read',
  lock: 'Review.Work',
  draft: 'Review.Work',
  approve: 'Review.Work',
  reject: 'Review.Work',
  assign: 'Review.Assign',
  reassign: 'Review.Assign',
  reassignLocked: 'Review.Manage',
  workOthers: 'Review.Manage',
  audit: 'Review.Audit.Read',
  forceUnlock: 'Review.ForceUnlock',
} as const;