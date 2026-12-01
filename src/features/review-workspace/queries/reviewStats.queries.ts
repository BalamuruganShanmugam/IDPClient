// S-004R statistics (WP-CS004R-12). Client spec §11.
// Source: GET /api/v1/reviews/stats (Review.Read). Refresh: mount, tab change, after every
// successful mutation (already invalidated via ['reviews'] prefix by WP-08..10 hooks), every
// 60 s while visible. Failure: badges show '–', one non-blocking Toast per failure streak.

import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getReviewStats } from '../api/reviewApi';
import { reviewQueryKeys } from './reviewWorkspaceView.queries';
import type { ReviewStatsResponse } from '../types/review';

export const STATS_REFRESH_MS = 60_000;

export function useReviewStatsQuery() {
  // 60 s polling only while the document is visible (§11 Refresh).
  const enabled = typeof document === 'undefined' || document.visibilityState === 'visible';

  const query = useQuery<ReviewStatsResponse, Error>({
    queryKey: reviewQueryKeys.stats(),
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const res = await getReviewStats(signal);
      return res.data;
    },
    staleTime: 0,
    refetchInterval: enabled ? STATS_REFRESH_MS : false,
  });

  // One non-blocking Toast per failure streak (§11): transitions error -> error are one streak.
  const streakNotifiedRef = useRef(false);
  useEffect(() => {
    if (query.isError && !streakNotifiedRef.current) {
      streakNotifiedRef.current = true;
      // Non-blocking notice; the queue grid is unaffected (§11).
      // eslint-disable-next-line no-console
      console.warn('Unable to load review statistics.');
    }
    if (!query.isError) {
      streakNotifiedRef.current = false;
    }
  }, [query.isError]);

  return query;
}

/** Counts above 999 render as '999+' with the exact value in the tooltip (§11). */
export function formatCount(count: number): { label: string; tooltip: string } {
  const label = count > 999 ? '999+' : String(count);
  return { label, tooltip: String(count) };
}

/** mm:ss, or h:mm:ss over 1 hour; null -> null (hidden, §11). */
export function formatAverageDuration(seconds: number | null): string | null {
  if (seconds == null) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Relative time for oldestNeedsReviewAt; null -> null (hidden, §11). */
export function formatRelativeTime(iso: string | null, now: number = Date.now()): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return null;
  const diffMinutes = Math.max(0, Math.floor((now - then) / 60_000));
  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(diffMinutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}