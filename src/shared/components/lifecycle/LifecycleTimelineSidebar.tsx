import { currentLifecycleStep, type LifecycleStep } from './lifecycleSteps';
import { SidebarShell } from './SidebarShell';
import { formatHistoryDate } from '@/features/history';

export type LifecycleStageDetail = { occurredAt?: string; detail?: string };

/** Detailed per-stage lifecycle (state + timestamp + detail). Complements, never duplicates, History. */
export function LifecycleTimelineSidebar({ steps, details, onClose }: {
  steps: LifecycleStep[];
  details: Record<string, LifecycleStageDetail | undefined>;
  onClose: () => void;
}) {
  const current = currentLifecycleStep(steps);
  return (
    <SidebarShell id="lifecycle-timeline-sidebar" label="Detailed processing lifecycle" title="Processing Timeline" onClose={onClose}>
      <ol className="document-viewer__timeline-steps document-viewer__timeline-steps--vertical document-timeline-detail">
        {steps.map((step) => {
          const detail = details[step.label];
          const state = step.failed ? 'Failed' : step.done ? 'Completed' : step.label === current ? 'Current State' : 'Pending';
          return (
            <li key={step.label} className={`document-timeline-detail__item${step.done ? ' is-done' : ''}`}>
              <strong>{step.done ? '✓' : step.failed ? '✕' : step.label === current ? '⏳' : '○'} {step.label}</strong>
              <span>{state}</span>
              {step.done && detail?.occurredAt ? <time dateTime={detail.occurredAt}>{formatHistoryDate(detail.occurredAt)}</time> : null}
              {detail?.detail ? <span className="muted">{detail.detail}</span> : null}
            </li>
          );
        })}
      </ol>
    </SidebarShell>
  );
}
