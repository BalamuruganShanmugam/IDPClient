import { Link } from 'react-router-dom';
import { AppCard } from '@/shared/components/Shell';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import type { ProcessingStatusStage } from '../types';

const stageTone: Record<ProcessingStatusStage['state'], 'neutral' | 'brand' | 'success' | 'warning' | 'danger'> = {
  completed: 'success',
  active: 'brand',
  pending: 'neutral',
  failed: 'danger',
};

function getStageDisplayLabel(stage: ProcessingStatusStage) {
  switch (stage.key) {
    case 'Upload':
      return 'Registered';
    case 'Document Registered':
      return 'Queued';
    case 'Processing Status':
      return 'Processing Status';
    case 'OCR':
      return stage.state === 'completed' ? 'OCR Complete' : 'OCR Processing';
    case 'Extraction Result':
      return stage.state === 'completed' ? 'Extraction Complete' : 'Extraction Processing';
    case 'Classification Result':
      return stage.state === 'completed' ? 'Classification Complete' : 'Classification Processing';
    case 'Validation Result':
      return stage.state === 'completed' ? 'Validation Complete' : stage.state === 'failed' ? 'Validation Required' : 'Validation Processing';
    case 'Review Workbench':
      return stage.state === 'completed' ? 'Review Complete' : 'Review Required';
    case 'Workflow / Approval':
      return stage.state === 'completed' ? 'Approved' : 'Approval Pending';
    default:
      return stage.label;
  }
}

export function ProgressTimeline({ stages, documentId }: { stages: ProcessingStatusStage[]; documentId: string }) {
  return (
    <AppCard>
      <div className="processing-timeline">
        <div className="processing-timeline__header">
          <div>
            <p className="eyebrow">Lifecycle timeline</p>
            <h3>Document processing milestones</h3>
          </div>
          <Badge tone="neutral">{documentId}</Badge>
        </div>

        <ol className="processing-timeline__list" aria-label="Document processing timeline">
          {stages.map((stage) => (
            <li key={stage.key} className={`processing-timeline__item processing-timeline__item--${stage.state}`}>
              <div className="processing-timeline__marker" aria-hidden="true" />
              <div className="processing-timeline__content">
                <div className="processing-timeline__row">
                  <strong>{getStageDisplayLabel(stage)}</strong>
                  <Badge tone={stageTone[stage.state]}>{stage.state}</Badge>
                </div>
                {stage.message ? <p>{stage.message}</p> : null}
                {stage.updatedAt ? <span className="muted">Updated {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(stage.updatedAt))}</span> : null}
                {stage.route && stage.state !== 'pending' ? (
                  <Link className="inline-link" to={stage.route}>
                    Open stage
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </AppCard>
  );
}
