import { formatStageLabel, type LifecycleState } from '@/models/LifecycleState';
import { StatusBadge } from './StatusBadge';
import { ProgressBar } from './ProgressBar';

export type ProgressSummaryProps = {
  status: LifecycleState;
  currentStage?: string;
  progress: number;
  lastUpdatedUtc?: string;
};

function formatTime(iso?: string) {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function ProgressSummary({ status, currentStage, progress, lastUpdatedUtc }: ProgressSummaryProps) {
  const stageDisplay = formatStageLabel(currentStage) || (status === 'Queued' ? 'Queued' : String(status));
  const time = formatTime(lastUpdatedUtc);

  return (
    <section className="progress-summary" aria-label="Processing summary">
      <div className="progress-summary__field">
        <span className="progress-summary__label">Status</span>
        <span className="progress-summary__value">
          <StatusBadge state={status} />
        </span>
      </div>
      <div className="progress-summary__field">
        <span className="progress-summary__label">Stage</span>
        <span className="progress-summary__value">{stageDisplay}</span>
      </div>
      <div className="progress-summary__field">
        <span className="progress-summary__label">Progress</span>
        <span className="progress-summary__value">{progress}%</span>
      </div>
      {time ? (
        <div className="progress-summary__field">
          <span className="progress-summary__label">Last Updated</span>
          <span className="progress-summary__value">{time}</span>
        </div>
      ) : null}
      <ProgressBar value={progress} stageLabel={stageDisplay} isFailed={status === 'Failed'} />
    </section>
  );
}
