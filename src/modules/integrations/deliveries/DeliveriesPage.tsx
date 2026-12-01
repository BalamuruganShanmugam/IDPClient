import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StateViews';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, PaginationFooter } from '@/shared/components/PaginationFooter';
import { ExportStatusBadge } from '@/features/review-workspace/fieldReview/ExportStatusBadge';
import { ExportDrawer } from '@/features/review-workspace/fieldReview/ExportDrawer';
import { connectorHealthLabel } from '@/features/review-workspace/fieldReview/exportsApi';
import { useExportMonitoring, useExportPage } from '@/features/review-workspace/fieldReview/useExportQueries';

// Server status filter values (GET /exports?status=). "Needs attention" is the permanent failures.
const STATUS_FILTERS = ['All', 'Pending', 'Queued', 'Exporting', 'Exported', 'Failed', 'FailedPermanent'] as const;
const STATUS_LABELS: Record<(typeof STATUS_FILTERS)[number], string> = {
  All: 'All', Pending: 'Pending', Queued: 'Queued', Exporting: 'Exporting', Exported: 'Exported', Failed: 'Failed', FailedPermanent: 'Failed permanently',
};

const when = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—');
/** The server sends the rate as a fraction (0.97) or a percentage (97); show a percentage either way. */
const formatRate = (rate: number) => `${Math.round(rate <= 1 ? rate * 100 : rate)}%`;
const HEALTH_PILL = { Healthy: 'p-ok', Warning: 'p-warn', Offline: 'p-bad', Unknown: 'p-warn' } as const;

export function DeliveriesPage() {
  const [params, setParams] = useSearchParams();
  const rawStatus = params.get('status') ?? 'All';
  const status = (STATUS_FILTERS as readonly string[]).includes(rawStatus) ? rawStatus : 'All';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const rawSize = Number(params.get('pageSize'));
  const pageSize = (PAGE_SIZE_OPTIONS as readonly number[]).includes(rawSize) ? rawSize : DEFAULT_PAGE_SIZE;
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useExportPage(page, pageSize, status);
  const monitoring = useExportMonitoring();

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => (value === null ? next.delete(key) : next.set(key, value)));
    setParams(next, { replace: true });
  };

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const metrics = monitoring.data?.metrics;
  const health = connectorHealthLabel(monitoring.data?.health?.status);

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Deliveries" />
          <h1>Deliveries</h1>
          <p className="sub">Track documents sent to external systems.</p>
        </div>
      </div>

      <section className="card" aria-label="Delivery monitoring" style={{ marginBottom: 14 }}>
        {monitoring.isError ? (
          <p className="muted">Monitoring is unavailable right now.</p>
        ) : !metrics ? (
          <p className="muted">Loading monitoring…</p>
        ) : (
          <div className="deliveries-summary">
            <div><span className="muted">Connector health</span><br /><span className={`pill ${HEALTH_PILL[health]}`}>{health}</span></div>
            <div><span className="muted">Exports</span><br /><b>{metrics.exportCount}</b></div>
            <div><span className="muted">Succeeded</span><br /><b>{metrics.successCount}</b></div>
            <div><span className="muted">Failed</span><br /><b>{metrics.failureCount}</b></div>
            <div><span className="muted">Retries</span><br /><b>{metrics.retryCount}</b></div>
            <div><span className="muted">Success rate</span><br /><b>{formatRate(metrics.successRate)}</b></div>
            <div><span className="muted">Avg delivery</span><br /><b>{Math.round(metrics.averageDeliveryDurationMs)} ms</b></div>
            <div><span className="muted">Last success</span><br /><b>{when(metrics.lastSuccess)}</b></div>
            <div><span className="muted">Last failure</span><br /><b>{when(metrics.lastFailure)}</b></div>
          </div>
        )}
      </section>

      <div className="repository-kpis" role="group" aria-label="Filter by status">
        {STATUS_FILTERS.map((value) => (
          <button key={value} type="button" className={`repository-kpi${status === value ? ' repository-kpi--active' : ''}`} aria-pressed={status === value}
            onClick={() => update({ status: value === 'All' ? null : value, page: null })}>
            <span className="repository-kpi__label">{STATUS_LABELS[value]}</span>
          </button>
        ))}
      </div>

      {list.isError ? (
        <ErrorState title="Deliveries unavailable" description={list.error instanceof Error ? list.error.message : 'Failed to load deliveries.'} onRetry={() => { void list.refetch(); }} />
      ) : list.isPending ? (
        <LoadingState title="Loading deliveries" description="Fetching exports." />
      ) : items.length === 0 ? (
        <EmptyState
          title={status === 'All' ? 'No deliveries yet' : 'No deliveries match this filter'}
          description={status === 'All' ? 'Exports appear here after documents are completed.' : 'Choose another status to see more.'}
        />
      ) : (
        <div className="tw">
          <table aria-label="Deliveries">
            <thead>
              <tr><th>Document</th><th>Destination</th><th>Status</th><th>Attempts</th><th>Updated</th><th>Created</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td><b>{item.documentName ?? item.documentId}</b></td>
                  <td>{item.destinationName ?? '—'}</td>
                  <td><ExportStatusBadge status={item.status} /></td>
                  <td>{item.attempts}</td>
                  <td>{when(item.updatedOn)}</td>
                  <td>{when(item.createdOn)}</td>
                  <td><button type="button" className="secondary-button" onClick={() => setOpenId(item.id)}>View details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationFooter
        page={page}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        pageSize={pageSize}
        totalCount={total}
        itemCount={items.length}
        noun="deliveries"
        isLoading={list.isPlaceholderData || list.isPending}
        onPageChange={(next) => update({ page: next === 1 ? null : String(next) })}
        onPageSizeChange={(size) => update({ pageSize: size === DEFAULT_PAGE_SIZE ? null : String(size), page: null })}
      />

      <ExportDrawer exportId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
