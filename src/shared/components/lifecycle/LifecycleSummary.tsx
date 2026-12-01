import { currentLifecycleStep, type LifecycleStep } from './lifecycleSteps';

/** Compact status-only lifecycle row (no timestamps, descriptions or users). */
export function LifecycleSummary({ steps, onViewFull }: { steps: LifecycleStep[]; onViewFull: () => void }) {
  const current = currentLifecycleStep(steps);
  return (
    <section className="panel card document-viewer__timeline" aria-label="Processing timeline">
      <h2>Processing Timeline</h2>
      <ol className="document-viewer__timeline-steps">
        {steps.map((step) => (
          <li key={step.label} className={step.done ? 'is-done' : ''}>{step.done ? '✓' : step.failed ? '✕' : step.label === current ? '⏳' : '○'} {step.label}</li>
        ))}
      </ol>
      <button type="button" className="document-viewer__link" onClick={onViewFull}>View Full Timeline →</button>
    </section>
  );
}
