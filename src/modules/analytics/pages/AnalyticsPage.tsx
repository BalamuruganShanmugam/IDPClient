import { useState } from 'react';
import { BarsChart, DonutChart, LineChart } from '@/shared/reference/ReferenceVisuals';
import { useAnalyticsSummary, useCorrections, useSources, useTimeseries } from '@/modules/monitoring/useMonitoringQueries';
import { CardError, ChartCard, KpiCard, SkeletonKpi } from '@/modules/monitoring/components/MetricCards';
import { bucketLabels, correctionColor, formatRate, NO_DATA_NOTE, STP_TOOLTIP } from '@/modules/monitoring/format';
import type { AnalyticsRange } from '@/services/analytics.service';

const RANGES: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];

function Kpis({ range }: { range: AnalyticsRange }) {
  const summary = useAnalyticsSummary(range);
  if (summary.isPending) return <div className="grid k4" style={{ marginBottom: 14 }}><SkeletonKpi /><SkeletonKpi /><SkeletonKpi /><SkeletonKpi /></div>;
  if (summary.isError) return <div className="card" style={{ marginBottom: 14 }}><CardError error={summary.error} onRetry={() => summary.refetch()} label="The KPIs" /></div>;
  const d = summary.data;
  const card = (label: string, rate: number | null, title?: string) => (
    <KpiCard label={label} value={formatRate(rate)} title={title} note={rate === null ? NO_DATA_NOTE : undefined} />
  );
  return (
    <div className="grid k4" style={{ marginBottom: 14 }}>
      {card('STP rate', d.stpRate, STP_TOOLTIP)}
      {card('Classifier accuracy', d.classifierAccuracy)}
      {card('Field extraction accuracy', d.fieldAccuracy)}
      {card('Documents without corrections', d.documentsWithoutCorrections)}
    </div>
  );
}

function StpChart({ range }: { range: AnalyticsRange }) {
  const series = useTimeseries('stp', range);
  const points = series.data?.points ?? [];
  return (
    <ChartCard
      title={<span title={STP_TOOLTIP}>STP rate over time (%)</span>}
      loading={series.isPending}
      error={series.isError ? series.error : null}
      empty={points.every((p) => p.value === 0)}
      emptyText="No finished documents in this period."
      onRetry={() => series.refetch()}
    >
      <LineChart values={points.map((p) => p.value)} labels={bucketLabels(points.map((p) => p.bucket), 'day')} />
    </ChartCard>
  );
}

function CorrectionsChart({ range }: { range: AnalyticsRange }) {
  const corrections = useCorrections(range);
  const rows = corrections.data ?? [];
  return (
    <ChartCard title="Most corrected fields" loading={corrections.isPending} error={corrections.isError ? corrections.error : null} empty={rows.length === 0} emptyText="No corrections in this period." onRetry={() => corrections.refetch()}>
      <BarsChart items={rows.map((r) => [r.displayName, r.share ?? 0, correctionColor(r.share)] as [string, number, string?])} />
    </ChartCard>
  );
}

function SourcesChart({ range }: { range: AnalyticsRange }) {
  const sources = useSources(range);
  const rows = sources.data ?? [];
  return (
    <ChartCard title="Documents by source" loading={sources.isPending} error={sources.isError ? sources.error : null} empty={rows.length === 0} emptyText="No documents received in this period." onRetry={() => sources.refetch()}>
      <DonutChart items={rows.map((r) => [r.source, r.share ?? 0] as [string, number])} />
    </ChartCard>
  );
}

/** Analytics (S-011): range chips, four KPIs, STP over time, most corrected fields and documents by source. */
export function AnalyticsPage() {
  const [range, setRange] = useState<AnalyticsRange>('7d');

  return (
    <>
      <div className="ph">
        <div>
          <h1>Analytics</h1>
          <p className="sub">How well automation is working, and where people still fix things.</p>
        </div>
        <div className="chips" role="group" aria-label="Range">
          {RANGES.map((r) => (
            <button key={r.value} type="button" className="chip" aria-pressed={range === r.value} onClick={() => setRange(r.value)}>{r.label}</button>
          ))}
        </div>
      </div>

      <Kpis range={range} />

      <div className="grid c2">
        <StpChart range={range} />
        <CorrectionsChart range={range} />
        <SourcesChart range={range} />
      </div>
    </>
  );
}
