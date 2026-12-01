type ConfidenceIndicatorProps = {
  value: number;
  label: string;
};

function confidenceTone(value: number) {
  if (value >= 95) {
    return 'confidence--high';
  }

  if (value >= 80) {
    return 'confidence--medium';
  }

  return 'confidence--low';
}

export function ConfidenceBadge({ value, label }: ConfidenceIndicatorProps) {
  return <span className={`confidence ${confidenceTone(value)}`} aria-label={`${label} ${value}%`}>{value}%</span>;
}

export function ConfidenceProgressBar({ value, label }: ConfidenceIndicatorProps) {
  const clampedValue = Math.max(0, Math.min(100, value));

  return (
    <div className="confidence-progress" aria-label={label} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clampedValue}>
      <span className={confidenceTone(value)} style={{ width: `${clampedValue}%` }} />
    </div>
  );
}
