// S-004R usePermissions hook (WP-CS004R-04). Reads authSlice.user.permissions (optional).
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';
import {
  hasPermission,
  REVIEW_WORK_ACTIONS,
  type ReviewPermission,
} from './reviewPermissions';
import { effectivePermissions } from './rolePermissions';
import type { MockUser } from '@/store/authSlice';

export function usePermissions() {
  const user = useSelector(
    (state: RootState) => (state.auth?.user ?? null) as Pick<MockUser, 'role' | 'permissions'> | null,
  );
  // Effective permissions: explicit auth permissions win; otherwise mapped from role.
  const permissions = effectivePermissions(user);

  const can = (permission: ReviewPermission) => hasPermission(permissions, permission);

  return {
    /** Raw list (never undefined — [] when absent). */
    permissions: permissions ?? [],
    can,
    /** Permission required per review action (REVIEW_WORK_ACTIONS). */
    canAction: (action: keyof typeof REVIEW_WORK_ACTIONS) => {
      const required = REVIEW_WORK_ACTIONS[action];
      return required ? can(required) : false;
    },
    /** §9.4: without Review.Assign the assignment controls are hidden, not disabled. */
    canAssign: can('Review.Assign'),
    canWork: can('Review.Work'),
    canManage: can('Review.Manage'),
    canAudit: can('Review.Audit.Read'),
    canForceUnlock: can('Review.ForceUnlock'),
    canRead: can('Review.Read'),
    /** Approve although error-severity rules fail (reason required, audited). */
    canOverride: can('Review.Override'),
  };
}