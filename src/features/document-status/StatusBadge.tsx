import type { LifecycleState } from '@/models/LifecycleState';

export type BadgeState = LifecycleState;

const presentation: Record<
  BadgeState,
  { label: string; icon: string; toneClass: string }
> = {
  Queued: { label: 'Queued', icon: '•', toneClass: 'lifecycle-status-badge--neutral' },
  Processing: { label: 'Processing', icon: '🔵', toneClass: 'lifecycle-status-badge--brand' },
  ReviewRequired: { label: 'Review Required', icon: '🟡', toneClass: 'lifecycle-status-badge--warning' },
  Approved: { label: 'Completed', icon: '✔', toneClass: 'lifecycle-status-badge--success' }, // legacy value, V1 shows Completed
  Completed: { label: 'Completed', icon: '🟢', toneClass: 'lifecycle-status-badge--success' },
  InReview: { label: 'In Review', icon: '🟦', toneClass: 'lifecycle-status-badge--brand' },
  Rejected: { label: 'Rejected', icon: '🔴', toneClass: 'lifecycle-status-badge--danger' },
  Failed: { label: 'Failed', icon: '🔴', toneClass: 'lifecycle-status-badge--danger' },
};

export type StatusBadgeProps = {
  state: BadgeState;
  className?: string;
};

/** Shared status badge with color-independent icon + text, WCAG contrast. */
export function StatusBadge({ state, className }: StatusBadgeProps) {
  const { label, icon, toneClass } = presentation[state];
  return (
    <span
      className={`lifecycle-status-badge ${toneClass} ${className ?? ''}`.trim()}
      role="status"
      aria-label={`Status: ${label}`}
    >
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </span>
  );
}

/** Backward compatibility with Phase 1 imports. */
export const LifecycleStatusBadge = StatusBadge;
