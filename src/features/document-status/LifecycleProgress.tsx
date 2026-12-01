import { formatStageLabel, resolveProgress, toLifecycleState } from '@/models/LifecycleState';
import { StatusBadge } from './StatusBadge';
import { ProgressBar } from './ProgressBar';

export type LifecycleProgressProps = {
  status: unknown;
  currentStage?: string;
  progress?: number;
};

/**
 * Three-line progress layout:
 * Line 1: Progress Bar
 * Line 2: Percentage
 * Line 3: Current Stage
 * Plus StatusBadge above.
 */
export function LifecycleProgress({ status, currentStage, progress }: LifecycleProgressProps) {
  const state = toLifecycleState(status, currentStage);
  const percent = resolveProgress(progress, currentStage, state);
  const stageDisplay = formatStageLabel(currentStage) || (state === 'Queued' ? 'Queued' : String(state));

  return (
    <div className="lifecycle-progress-stacked">
      <div style={{ marginBottom: 4 }}>
        <StatusBadge state={state} />
      </div>
      <div className="lifecycle-progress-stacked__line1">
        <ProgressBar value={percent} stageLabel={stageDisplay} isFailed={state === 'Failed'} />
      </div>
      <div className="lifecycle-progress-stacked__line2">{percent}%</div>
      <div className="lifecycle-progress-stacked__line3">{stageDisplay}</div>
    </div>
  );
}
