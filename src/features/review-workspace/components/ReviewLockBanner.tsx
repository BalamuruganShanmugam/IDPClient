// S-004R lock banner (WP-CS004R-07). §12.3 owner chip, §12.5 read-only cause, §12.6 conflict panel.
import type { LockBanner } from '../hooks/useReviewLock';

const READ_ONLY_COPY: Record<string, string> = {
  'other-owner': 'This review is being edited by another user.',
  'no-permission': 'You need Review Work permission to edit this review.',
  'assigned-else': 'This review is assigned to another reviewer.',
  terminal: 'This review is completed and is read-only.',
  expired: 'Your lock expired. Your unsaved edits are kept.',
};

export function ReviewLockBanner({
  banner,
  onRetry,
  onReturnToQueue,
  onRefresh,
  onExtend,
}: {
  banner: LockBanner;
  onRetry?: () => void;
  onReturnToQueue?: () => void;
  onRefresh?: () => void;
  onExtend?: () => void;
}) {
  if (!banner) return null;

  if (banner.mode === 'owner') {
    return (
      <div className="review-lock-banner review-lock-banner--owner" role="status">
        <span>
          Locked by you · expires {banner.expiresAt}
        </span>
        {onExtend && (
          <button type="button" onClick={onExtend} className="review-lock-banner__action">
            Extend lock
          </button>
        )}
      </div>
    );
  }

  if (banner.mode === 'conflict') {
    return (
      <div className="review-lock-banner review-lock-banner--conflict" role="alert">
        <p>
          This review is being edited by {banner.lockedByName}
          {banner.expiresAt ? ` · expires ${banner.expiresAt}` : ''}.
        </p>
        <div className="review-lock-banner__actions">
          {onReturnToQueue && (
            <button type="button" onClick={onReturnToQueue}>Return To Queue</button>
          )}
          {onRetry && <button type="button" onClick={onRetry}>Retry</button>}
          {onRefresh && <button type="button" onClick={onRefresh}>Refresh Workspace</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="review-lock-banner review-lock-banner--read-only" role="status">
      <span>{READ_ONLY_COPY[banner.cause] ?? 'This review is read-only.'}</span>
    </div>
  );
}