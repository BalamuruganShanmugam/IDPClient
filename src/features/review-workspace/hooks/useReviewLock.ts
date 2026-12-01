// S-004R review locking hook (WP-CS004R-07). Client spec §12.1-12.7.
// Acquisition on open (canWork + NeedsReview/InReview), owner renewal keepalive (§12.2),
// read-only mode surface (§12.5), 423 conflict (§12.6), 403 vs 423 distinction (§12.7).

import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { acquireReviewLock, releaseReviewLock } from '../api/reviewApi';
import { ReviewApiError } from '../api/reviewHttpClient';
import { reviewQueryKeys } from '../queries/reviewWorkspaceView.queries';
import { isLockOwnedAndActive, reviewSessionActions } from '../store/reviewSessionSlice';
import type { RootState } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { usePermissions } from '../permissions/usePermissions';

const RENEWAL_THRESHOLD_MS = 3 * 60_000; // §12.2: renew under 3 minutes remaining
const RENEWAL_MIN_INTERVAL_MS = 60_000; // §12.2: at most once per 60 s
const ACTIVITY_WINDOW_MS = 2 * 60_000; // §12.2: user active = input in last 2 minutes

export type LockOutcome =
  | { kind: 'acquired'; lock: { lockedBy: string; lockedByName: string; acquiredAt: string; expiresAt: string; isOwnedByCaller: true } }
  | { kind: 'conflict'; lockedBy?: string; expiresAt?: string } // 423 (§12.6)
  | { kind: 'forbidden' } // 403 (§12.7): assignment ownership / permission
  | { kind: 'gone' } // 409: terminal
  | { kind: 'error'; message: string };

export type LockBanner =
  | null
  | { mode: 'owner'; lockedByName: string; expiresAt: string } // §12.3 editable
  | { mode: 'read-only'; cause: 'other-owner' | 'no-permission' | 'assigned-else' | 'terminal' | 'expired' } // §12.5
  | { mode: 'conflict'; lockedByName: string; expiresAt?: string }; // §12.6

function formatClock(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/**
 * Workspace lock lifecycle. Call once per open workspace.
 * `lastActivityAt` (ms epoch) tracks user activity for §12.2 keepalive.
 */
export function useReviewLock(options: {
  reviewId: string;
  reviewStatus?: 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected';
  canWork: boolean;
  initialLock: { lockedBy: string; lockedByName: string; acquiredAt: string; expiresAt: string; isOwnedByCaller: boolean } | null;
  lastActivityAt?: number;
  onAcquired?: () => void; // refetch workspace (rowVersion changed) per §12.1 step 3
}) {
  const { reviewId, reviewStatus, canWork, initialLock } = options;
  // §12.1: acquisition waits until the workspace (and therefore the session seed) has loaded;
  // acquiring before the first sessionStarted seed would be reset by it (feature validation finding).
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { canWork: permissionCanWork } = usePermissions();
  const lastRenewalRef = useRef<number>(0);
  const lastActivityRef = useRef<number>(Date.now());
  useEffect(() => {
    lastActivityRef.current = options.lastActivityAt ?? Date.now();
  }, [options.lastActivityAt]);

  const session = useAppSelector((state: RootState) => state.reviewSession);
  const lock = session.lock ?? (initialLock && initialLock.isOwnedByCaller ? initialLock : null);

  const acquire = useMutation({
    mutationFn: async (purpose: 'acquire' | 'renew' | 'reacquire') => {
      const res = await acquireReviewLock(reviewId);
      return res.data;
    },
    onSuccess: (data, purpose) => {
      dispatch(reviewSessionActions.lockAcquired({
        lockedBy: data.lockedBy,
        lockedByName: data.lockedByName,
        acquiredAt: data.acquiredAt,
        expiresAt: data.expiresAt,
        isOwnedByCaller: true,
      }));
      lastRenewalRef.current = Date.now();

      if (purpose === 'acquire') options.onAcquired?.(); // §12.1 step 3: refetch for rowVersion
    },
  });

  const release = useMutation({
    mutationFn: async () => {
      await releaseReviewLock(reviewId);
    },
    onMutate: () => {
      dispatch(reviewSessionActions.lockReleased());
    },
    onError: () => {
      // Best-effort unlock (Lock §15): server-side expiry is authoritative.
    },
  });

  // §12.1 acquisition on open.
  useEffect(() => {
    if (!reviewStatus) return; // workspace not loaded yet
    if (reviewStatus !== 'NeedsReview' && reviewStatus !== 'InReview') return;
    if (!canWork && !permissionCanWork) return;
    if (initialLock && !initialLock.isOwnedByCaller) {
      const unexpired = initialLock.expiresAt && new Date(initialLock.expiresAt).getTime() > Date.now();
      if (unexpired) {
        dispatch(reviewSessionActions.readOnly('other-owner'));
        return;
      }
    }
    if (!initialLock || initialLock.isOwnedByCaller) {
      acquire.mutate('acquire');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewId, reviewStatus, canWork, initialLock?.lockedBy, initialLock?.isOwnedByCaller]);

  // §12.2 keepalive renewal.
  useEffect(() => {
    if (!lock?.isOwnedByCaller) return;
    const tick = () => {
      const now = Date.now();
      const expires = new Date(lock.expiresAt).getTime();
      const active = now - lastActivityRef.current < ACTIVITY_WINDOW_MS;
      if (expires - now < RENEWAL_THRESHOLD_MS && active && now - lastRenewalRef.current > RENEWAL_MIN_INTERVAL_MS) {
        lastRenewalRef.current = now;
        acquire.mutate('renew');
      }
    };
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [lock?.expiresAt, lock?.isOwnedByCaller]);

  // §12.6/12.7 outcome of the last acquisition attempt.
  const outcome: LockOutcome | null = acquire.isError
    ? (() => {
        const err = acquire.error;
        if (err instanceof ReviewApiError) {
          if (err.status === 423) {
            dispatch(reviewSessionActions.readOnly('other-owner'));
            return { kind: 'conflict', lockedBy: err.problem?.lockedBy, expiresAt: err.problem?.expiresAt };
          }
          if (err.status === 403) {
            dispatch(reviewSessionActions.readOnly('assigned-else'));
            return { kind: 'forbidden' };
          }
          if (err.status === 409) {
            dispatch(reviewSessionActions.readOnly('terminal'));
            return { kind: 'gone' };
          }
          return { kind: 'error', message: err.message };
        }
        return { kind: 'error', message: err instanceof Error ? err.message : 'Lock failed.' };
      })()
    : null;

  // §12.5/12.3 banner.
  const banner: LockBanner = lock?.isOwnedByCaller
    ? { mode: 'owner', lockedByName: lock.lockedByName, expiresAt: formatClock(lock.expiresAt) }
    : outcome?.kind === 'conflict'
      ? { mode: 'conflict', lockedByName: 'another reviewer', expiresAt: outcome.expiresAt ? formatClock(outcome.expiresAt) : undefined }
      : { mode: 'read-only', cause: session.readOnlyCause ?? 'other-owner' };

  const refetchWorkspace = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: reviewQueryKeys.workspace(reviewId) });
  }, [queryClient, reviewId]);

  useEffect(
    () => () => {
      // Auto-release on unmount is NOT forced: §12.5 best-effort policy (Lock §15)
      // leaves expiry to the server; explicit unlock is a user action (footer button).
    },
    [],
  );

  return {
    lock,
    banner,
    outcome,
    isEditable: isLockOwnedAndActive(session) && Boolean(lock?.isOwnedByCaller),
    acquire: acquire.mutate,
    reacquire: () => acquire.mutate('reacquire'),
    release: release.mutate,
    refetchWorkspace,
  };
}