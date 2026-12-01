import { workflowStages, type WorkflowStage } from '@/services/mockData';
import type { DocumentLifecycleStage } from '../models';

type LifecycleTimelineProps = {
  currentStage: WorkflowStage | string;
  progress?: number;
  stages?: DocumentLifecycleStage[];
  title?: string;
};

function resolveStages(currentStage: WorkflowStage | string, stages?: DocumentLifecycleStage[]): DocumentLifecycleStage[] {
  if (stages && stages.length > 0) {
    return stages;
  }

  const activeIndex = workflowStages.indexOf(currentStage as WorkflowStage);

  return workflowStages.map((stage, index) => ({
    key: stage,
    label: stage,
    state: (activeIndex < 0 ? 'pending' : index < activeIndex ? 'completed' : index === activeIndex ? 'active' : 'pending') as DocumentLifecycleStage['state'],
  }));
}

export function LifecycleTimeline({ currentStage, progress, stages, title = 'Lifecycle timeline' }: LifecycleTimelineProps) {
  const resolvedStages = resolveStages(currentStage, stages);

  return (
    <section className="card lifecycle-timeline" aria-label={title}>
      <div className="lifecycle-timeline__header">
        <h3>{title}</h3>
        {typeof progress === 'number' ? <span className="muted">{progress}% complete</span> : null}
      </div>
      <ol className="lifecycle-timeline__list">
        {resolvedStages.map((stage, index) => (
          <li key={stage.key} className={`lifecycle-timeline__item lifecycle-timeline__item--${stage.state}`}>
            <span className="lifecycle-timeline__step">{index + 1}</span>
            <div className="lifecycle-timeline__body">
              <strong>{stage.label}</strong>
              {stage.message ? <p className="muted">{stage.message}</p> : null}
            </div>
          </li>
        ))}
      </ol>
      {typeof progress === 'number' ? (
        <div className="sf-progress lifecycle-timeline__progress" aria-label="Document progress meter">
          <span style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      ) : null}
    </section>
  );
}
