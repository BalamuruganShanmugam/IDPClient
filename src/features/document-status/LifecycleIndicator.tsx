import { stageStepIndex } from '@/models/LifecycleState';

const STEPS = ['Classification', 'Extraction', 'Review Preparation'] as const;

export type LifecycleIndicatorProps = {
  /** Backend currentStage; drives the active step. */
  stage?: string;
};

export function LifecycleIndicator({ stage }: LifecycleIndicatorProps) {
  const active = stageStepIndex(stage);
  const done = (stage ?? '').replace(/[^a-z]/gi, '').toLowerCase() === 'extractioncompleted';

  return (
    <ol className="lifecycle-indicator" aria-label="Processing lifecycle">
      {STEPS.map((step, index) => {
        const isActive = index === active;
        const isCompleted = index < active || (done && index === active);
        return (
          <li
            key={step}
            className={`lifecycle-indicator__item ${isActive ? 'lifecycle-indicator__item--current' : ''} ${isCompleted ? 'lifecycle-indicator__item--completed' : ''}`.trim()}
            aria-current={isActive ? 'step' : undefined}
          >
            <span aria-hidden="true">{isCompleted ? '✔' : `${index + 1}.`}</span>
            <span>{step}</span>
            {index < STEPS.length - 1 ? <span className="lifecycle-indicator__arrow" aria-hidden="true">→</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
