import { memo } from 'react';

export type ProgressBarProps = {
  value: number;
  stageLabel?: string;
  isFailed?: boolean;
  className?: string;
};

/**
 * 8px height, 999px radius, 300ms transition.
 * aria-valuetext provides "<Stage>, <n>%" to assistive tech.
 */
export const ProgressBar = memo(function ProgressBar({
  value,
  stageLabel,
  isFailed = false,
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const accessibleText = stageLabel ? `${stageLabel}, ${clamped}%` : `${clamped}%`;

  return (
    <div
      className={`lifecycle-progressbar ${className ?? ''}`.trim()}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-valuetext={accessibleText}
      aria-label={stageLabel ? `Processing progress: ${stageLabel}` : 'Processing progress'}
    >
      <span
        className={`lifecycle-progressbar__fill ${isFailed ? 'lifecycle-progressbar__fill--danger' : ''}`.trim()}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
});
