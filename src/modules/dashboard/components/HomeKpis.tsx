import { useAnalyticsSummary } from '@/modules/monitoring/useMonitoringQueries';
import { CardError, KpiCard, SkeletonKpi } from '@/modules/monitoring/components/MetricCards';
import { documentsDelta, durationDelta, formatRate, formatSeconds, STP_TOOLTIP, stpDelta } from '@/modules/monitoring/format';

/** Home KPI cards (R1): documents today, STP (7 days), waiting for review with the work estimate, average time to complete. */
export function HomeKpis() {
  const summary = useAnalyticsSummary('7d');

  if (summary.isPending) {
    return (
      <div className="grid k4" style={{ marginBottom: 14 }}>
        <SkeletonKpi /><SkeletonKpi /><SkeletonKpi /><SkeletonKpi />
      </div>
    );
  }

  if (summary.isError) {
    return (
      <div className="card" style={{ marginBottom: 14 }}>
        <CardError error={summary.error} onRetry={() => summary.refetch()} label="Today's numbers" />
      </div>
    );
  }

  const data = summary.data;
  return (
    <div className="grid k4" style={{ marginBottom: 14 }}>
      <KpiCard label="Documents today" value={String(data.documentsToday)} delta={documentsDelta(data.documentsToday, data.documentsYesterday)} />
      <KpiCard
        label="Straight-through rate"
        title={STP_TOOLTIP}
        value={formatRate(data.stpRate)}
        delta={stpDelta(data.stpRate, data.stpRatePrevious)}
        note={data.stpRate === null ? 'No data in this period' : 'Last 7 days'}
      />
      <KpiCard
        label="Waiting for review"
        value={String(data.waitingForReview)}
        note={data.waitingForReview > 0 ? `About ${data.estimatedReviewMinutes} min of work` : 'Nothing waiting'}
      />
      <KpiCard
        label="Average time to complete"
        value={formatSeconds(data.averageTimeToCompleteSeconds)}
        delta={durationDelta(data.averageTimeToCompleteSeconds, data.averageTimeToCompleteSecondsPrevious)}
        note={data.averageTimeToCompleteSeconds === null ? 'No data in this period' : 'Last 7 days'}
      />
    </div>
  );
}
