import { formatStageLabel, type LifecycleState } from '@/models/LifecycleState';
import { ProgressBar } from '@/features/document-status/ProgressBar';

type ProcessingStateViewProps = {
  state: LifecycleState;
  currentStage: string;
  progress: number;
};

/** Shown instead of the PDF viewer / extraction data until the document is ReviewRequired. */
export function ProcessingStateView({ state, currentStage, progress }: ProcessingStateViewProps) {
  const stageLabel = formatStageLabel(currentStage) || state;

  return (
    <div className="panel card" role="status" aria-live="polite">
      <strong>{state === 'Queued' ? 'Document Processing' : stageLabel}</strong>
      <p className="muted">Current Status: {state === 'Queued' ? 'Queued' : stageLabel}</p>
      <p className="muted">Progress: {progress}%</p>
      <ProgressBar value={progress} stageLabel={stageLabel} />
    </div>
  );
}
