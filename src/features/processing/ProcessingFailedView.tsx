import { useNavigate } from 'react-router-dom';

import { AppRoutes } from '@/app/routing/RouteConstants';
import { StatusBadge } from '@/features/document-status/StatusBadge';
import { ProgressBar } from '@/features/document-status/ProgressBar';
import { DEFAULT_FAILURE_REASON, FAILURE_TITLES, mapFailureState } from '@/models/failureMapping';
import { formatStageLabel } from '@/models/LifecycleState';
import type { DocumentStatusDto } from '@/models/DocumentStatusDto';

type ProcessingFailedViewProps = {
  status: DocumentStatusDto;
  documentName?: string;
};

function formatDateTime(iso?: string) {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d.toLocaleString();
}

export function ProcessingFailedView({ status, documentName }: ProcessingFailedViewProps) {
  const navigate = useNavigate();
  const failureState = mapFailureState(status.failureCode, status.currentStage);
  const stage = formatStageLabel(status.currentStage);
  const lastUpdated = formatDateTime(status.lastUpdatedUtc);

  return (
    <div className="processing-failed-view">
      <section className="failure-summary-card" aria-labelledby="processing-failed-heading">
        <h1 id="processing-failed-heading" className="failure-summary-card__heading">Document Processing Failed</h1>
        {documentName ? <div><strong>Document Name:</strong> {documentName}</div> : null}
        <div><strong>Current Status:</strong> <StatusBadge state="Failed" /></div>
        {stage ? <div><strong>Current Stage:</strong> {stage}</div> : null}
        <div><strong>Failure Reason:</strong></div>
        <div className="failure-summary-card__reason">{status.failureReason ?? DEFAULT_FAILURE_REASON}</div>
        {lastUpdated ? <div><strong>Last Updated:</strong> {lastUpdated}</div> : null}
        <ProgressBar value={Math.min(status.progress, 99)} stageLabel={stage} isFailed />
      </section>
      <div className="processing-error-panel processing-error-panel--alert" role="alert">
        <span>{FAILURE_TITLES[failureState]}</span>
        {status.failureCode ? <span>Failure Code: {status.failureCode}</span> : null}
      </div>
      <div>
        <button type="button" className="btn pri" onClick={() => navigate(AppRoutes.documentsRepository)}>
          Back To Repository
        </button>
      </div>
    </div>
  );
}
