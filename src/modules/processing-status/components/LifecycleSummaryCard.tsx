import { Link } from 'react-router-dom';
import { AppCard } from '@/shared/components/Shell';
import { ProgressBarComponent, Badge } from '@/shared/components/SyncfusionWrappers';
import { StatusBadge } from './StatusBadge';
import type { ProcessingStatusPageModel } from '../types';

export function LifecycleSummaryCard({
  page,
  onRefresh,
  refreshing,
}: {
  page: ProcessingStatusPageModel;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <AppCard>
      <div className="processing-summary">
        <div className="processing-summary__header">
          <div>
            <p className="eyebrow">Processing status</p>
            <h2>{page.documentName}</h2>
            <p className="muted">Document {page.documentId} · Current stage {page.currentStage} · {page.documentStatus}</p>
          </div>
          <div className="processing-summary__actions">
            <StatusBadge status={page.documentStatus} />
            <button className="button secondary" type="button" onClick={onRefresh} disabled={refreshing}>
              {refreshing ? 'Refreshing…' : 'Refresh status'}
            </button>
          </div>
        </div>

        <div className="processing-summary__progress">
          <div className="processing-summary__progress-meta">
            <span>{page.progress}% complete</span>
            <Badge tone="neutral">Confidence {page.confidence}%</Badge>
          </div>
          <ProgressBarComponent value={page.progress} label={`${page.documentName} processing progress`} />
        </div>

        <dl className="processing-summary__meta-list">
          <div>
            <dt>Started</dt>
            <dd>{page.startedAtLabel}</dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>{page.lastUpdatedLabel}</dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{page.durationLabel}</dd>
          </div>
          <div>
            <dt>Current stage</dt>
            <dd>{page.currentStage}</dd>
          </div>
        </dl>

        <div className="processing-summary__actions processing-summary__actions--links">
          {page.actions.map((action) => (
            action.disabled ? (
              <button key={action.label} className="button tertiary" type="button" disabled title={action.label}>
                {action.label}
              </button>
            ) : (
              <Link key={action.label} className="button tertiary" to={action.to}>
                {action.label}
              </Link>
            )
          ))}
        </div>
      </div>
    </AppCard>
  );
}
