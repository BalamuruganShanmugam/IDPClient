import { LineChart } from '@/shared/reference/ReferenceVisuals';
import { useTimeseries } from '@/modules/monitoring/useMonitoringQueries';
import { ChartCard } from '@/modules/monitoring/components/MetricCards';
import { bucketLabels } from '@/modules/monitoring/format';
import type { DailyCount } from '../documentsPerDay';

/**
 * "Documents per day" (R5): the last 7 days including today, 0 for empty days, weekday labels in UTC (server series).
 * Roles without Analytics.Read get the same 7 days counted from the document list Home already loads.
 */
export function DocumentsPerDayChart({ useServer, localCounts }: { useServer: boolean; localCounts: DailyCount[] }) {
  const series = useTimeseries('documents', '7d', { enabled: useServer });
  const points = useServer
    ? (series.data?.points ?? []).map((p, i, all) => ({ value: p.value, label: bucketLabels(all.map((x) => x.bucket), 'day')[i] }))
    : localCounts.map((d) => ({ value: d.count, label: d.label }));

  return (
    <ChartCard
      title="Documents per day"
      loading={useServer && series.isPending}
      error={useServer && series.isError ? series.error : null}
      empty={points.every((p) => p.value === 0)}
      emptyText="No documents received in the last 7 days."
      onRetry={() => series.refetch()}
    >
      <LineChart values={points.map((p) => p.value)} labels={points.map((p) => p.label)} />
    </ChartCard>
  );
}
