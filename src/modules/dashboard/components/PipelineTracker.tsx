import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { usePipeline } from '@/modules/monitoring/useMonitoringQueries';
import { CardError } from '@/modules/monitoring/components/MetricCards';
import { PIPELINE_STAGES, type PipelineStageName } from '@/services/monitor.service';

/** Where a stage opens (R3.2): Review opens the queue; the others open Analytics > Transactions for that stage. */
export function stageLink(stage: PipelineStageName, canReview: boolean, canMonitor: boolean): string | null {
  if (stage === 'Review') return canReview ? AppRoutes.reviewsQueue : null;
  return canMonitor ? `${AppRoutes.analytics}?tab=transactions&stage=${stage}` : null;
}

/** "Pipeline right now" (R3): counts per stage from the server, links by role (R3.3, R11.5). */
export function PipelineTracker({ canReview, canMonitor }: { canReview: boolean; canMonitor: boolean }) {
  const pipeline = usePipeline();
  const counts = new Map((pipeline.data ?? []).map((row) => [row.stage, row.count]));

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <h2>Pipeline right now</h2>
      {pipeline.isError ? <CardError error={pipeline.error} onRetry={() => pipeline.refetch()} label="The pipeline" /> : (
        <div className="flow" aria-busy={pipeline.isPending}>
          {PIPELINE_STAGES.flatMap((stage, index) => {
            const count = pipeline.isPending ? '…' : String(counts.get(stage) ?? 0);
            const to = stageLink(stage, canReview, canMonitor);
            const content = (<><b>{count}</b><span>{stage}</span></>);
            const node = to
              ? <Link key={stage} to={to} className="stage" aria-label={`${stage}: ${count} documents`}>{content}</Link>
              : <div key={stage} className="stage" aria-label={`${stage}: ${count} documents`}>{content}</div>;
            return index < PIPELINE_STAGES.length - 1 ? [node, <span key={`${stage}-arrow`} className="arrow" aria-hidden="true">›</span>] : [node];
          })}
        </div>
      )}
    </div>
  );
}
