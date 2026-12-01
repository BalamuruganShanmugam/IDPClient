import { workflowStages, type WorkflowStage } from '@/services/mockData';

export function DocumentPipelineRail({ currentStage }: { currentStage: WorkflowStage | string }) {
  const activeIndex = workflowStages.indexOf(currentStage as WorkflowStage);

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <h2>Document lifecycle</h2>
      <div className="flow" aria-label="Document pipeline stages">
        {workflowStages.flatMap((stage, index) => {
          const isActive = index === activeIndex;
          const isComplete = activeIndex >= 0 && index < activeIndex;

          const stageButton = (
            <button
              key={`stage-${stage}`}
              type="button"
              className="stage"
              aria-pressed={isActive}
              aria-label={`${stage}${isActive ? ' current stage' : ''}`}
              style={{
                opacity: isComplete || isActive || activeIndex < 0 ? 1 : 0.72,
                outline: isActive ? '2px solid var(--accent)' : 'none',
              }}
            >
              <b>{index + 1}</b>
              <span>{stage}</span>
            </button>
          );

          if (index < workflowStages.length - 1) {
            return [stageButton, <span key={`arrow-${stage}`} className="arrow">›</span>];
          }

          return [stageButton];
        })}
      </div>
    </div>
  );
}
