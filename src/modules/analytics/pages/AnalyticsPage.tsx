import { useSearchParams } from 'react-router-dom';
import { BarsChart, DonutChart, LineChart } from '@/shared/reference/ReferenceVisuals';
import { useAnalyticsSummary, useCorrections, useMonitorOverview, useSources, useTimeseries } from '@/modules/monitoring/useMonitoringQueries';
import { CardError, ChartCard, KpiCard, SkeletonKpi } from '@/modules/monitoring/components/MetricCards';
import { bucketLabels, correctionColor, formatRate, NO_DATA_NOTE, STP_TOOLTIP } from '@/modules/monitoring/format';
import { OverviewTab } from '@/modules/monitor/components/OverviewTab';
import { TransactionsTab, type TxFilters } from '@/modules/monitor/components/TransactionsTab';
import { ErrorsTab } from '@/modules/monitor/components/ErrorsTab';
import { canAccess } from '@/app/access/roleAccess';
import { useAppSelector } from '@/store/hooks';
import type { AnalyticsRange } from '@/services/analytics.service';

const RANGES: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];

/**
 * Tabs of the Analytics page. Insights is the former Analytics content; Live health, Transactions and Errors are the former
 * Monitor tabs (/monitor redirects here). "transactions" and "errors" keep Monitor's ?tab= values; Monitor's "overview" is read as "health".
 */
export type AnalyticsTab = 'insights' | 'health' | 'transactions' | 'errors';
const TABS: Array<{ id: AnalyticsTab; label: string }> = [
  { id: 'insights', label: 'Insights' },
  { id: 'health', label: 'Live health' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'errors', label: 'Errors' },
];

export function tabFromParam(value: string | null): AnalyticsTab {
  if (value === 'overview') return 'health';
  return TABS.find((t) => t.id === value)?.id ?? 'insights';
}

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

/** Insights (S-011): range chips, four KPIs, STP over time, most corrected fields and documents by source. */
function InsightsTab({ range, onRange }: { range: AnalyticsRange; onRange: (range: AnalyticsRange) => void }) {
  return (
    <>
      <div className="bar" style={{ justifyContent: 'flex-end' }}>
        <div className="chips" role="group" aria-label="Range">
          {RANGES.map((r) => (
            <button key={r.value} type="button" className="chip" aria-pressed={range === r.value} onClick={() => onRange(r.value)}>{r.label}</button>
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

/**
 * The former Monitor tabs. Mounted only while one of them is open, so the overview's 30-second refresh (which also supplies
 * the schema filter lists) does not run on Insights.
 */
function MonitorTabs({ tab, filters, update }: { tab: Exclude<AnalyticsTab, 'insights'>; filters: TxFilters; update: (next: Record<string, string | number>) => void }) {
  const user = useAppSelector((state) => state.auth.user);
  const canReview = canAccess(user, 'review');
  const overview = useMonitorOverview();
  const schemas = (overview.data?.rows ?? []).filter((r) => r.kind === 'Process').map((r) => r.schemaName);

  if (tab === 'health') {
    return <OverviewTab onOpenSchema={(schema) => update({ tab: 'transactions', schema, stage: '', status: '', period: '', page: 1 })} />;
  }
  if (tab === 'transactions') {
    return <TransactionsTab filters={filters} schemas={schemas} canReview={canReview} onChange={(next) => update(next as Record<string, string | number>)} />;
  }
  return <ErrorsTab schemas={schemas} />;
}

/**
 * Analytics (S-011): Insights plus the former Monitor tabs (Live health, Transactions, Errors). The tab, the Insights range and
 * the Transactions filters live in the URL (R7.2).
 */
export function AnalyticsPage() {
  const [params, setParams] = useSearchParams();
  const tab = tabFromParam(params.get('tab'));
  const range: AnalyticsRange = params.get('range') === '30d' ? '30d' : '7d';

  const filters: TxFilters = {
    schema: params.get('schema') ?? '',
    stage: params.get('stage') ?? '',
    status: params.get('status') ?? '',
    period: params.get('period') ?? '',
    page: Math.max(1, Number(params.get('page') ?? 1) || 1),
  };

  const update = (next: Record<string, string | number>) => {
    const merged = new URLSearchParams(params);
    Object.entries(next).forEach(([key, value]) => {
      const isDefault = value === '' || (key === 'page' && value === 1) || (key === 'tab' && value === 'insights') || (key === 'range' && value === '7d');
      if (isDefault) merged.delete(key);
      else merged.set(key, String(value));
    });
    setParams(merged);
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>Analytics</h1>
          <p className="sub">How well automation is working, and the live health of every document type and transaction.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Analytics tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => update({ tab: t.id })}>{t.label}</button>
        ))}
      </div>

      {tab === 'insights'
        ? <InsightsTab range={range} onRange={(next) => update({ range: next })} />
        : <MonitorTabs tab={tab} filters={filters} update={update} />}
    </>
  );
}
