import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTransactions } from '@/modules/monitoring/useMonitoringQueries';
import { CardError } from '@/modules/monitoring/components/MetricCards';
import { formatTime, shortId } from '@/modules/monitoring/format';
import { PIPELINE_STAGES, type TransactionItem } from '@/services/monitor.service';
import { resolveReviewIdForDocument } from '@/features/review-workspace/api/resolveReviewForDocument';
import { EventLogDialog } from './EventLogDialog';

export const PAGE_SIZE = 25;
export const PERIODS = [
  { value: '1h', label: 'Last hour', hours: 1 },
  { value: '24h', label: 'Last 24 hours', hours: 24 },
  { value: '7d', label: 'Last 7 days', hours: 24 * 7 },
  { value: '30d', label: 'Last 30 days', hours: 24 * 30 },
] as const;
export const STATUSES = ['Processing', 'ReviewRequired', 'Completed', 'Failed', 'Rejected'] as const;

export type TxFilters = { schema: string; stage: string; status: string; period: string; page: number };

/** The Pipeline stage shown for a transaction (same rule as the server's stage mapping). */
export function stageOf(item: TransactionItem): string {
  const status = (item.documentStatus ?? '').replace(/\s/g, '').toLowerCase();
  const stage = (item.currentStage ?? '').toLowerCase();
  if (status === 'reviewrequired' || status === 'needsreview') return 'Review';
  if (['completed', 'approved', 'ready', 'rejected', 'failed', 'archived'].includes(status)) return '—';
  if (stage.startsWith('classification')) return 'Classify';
  if (stage.startsWith('extraction')) return 'Extract';
  if (stage === 'validationrequired') return 'Validate';
  return 'Ingest';
}

const needsReview = (item: TransactionItem) => stageOf(item) === 'Review';

function OpenForReview({ item }: { item: TransactionItem }) {
  const navigate = useNavigate();
  const [state, setState] = useState<'idle' | 'busy' | 'missing'>('idle');
  const name = item.displayFileName ?? item.fileName ?? item.documentId;
  return (
    <>
      <button
        type="button"
        className="btn sm pri"
        disabled={state === 'busy'}
        onClick={async () => {
          setState('busy');
          const reviewId = await resolveReviewIdForDocument(item.documentId, name).catch(() => null);
          if (reviewId) navigate(`/reviews/${reviewId}/workspace`);
          else setState('missing');
        }}
      >
        Open for review
      </button>
      {state === 'missing' ? <small className="dn" role="alert"> No review found.</small> : null}
    </>
  );
}

/** Monitor > Transactions (R7): filters kept in the URL, event log, Open for review, empty state. */
export function TransactionsTab({ filters, schemas, canReview, onChange }: {
  filters: TxFilters;
  schemas: string[];
  canReview: boolean;
  onChange: (next: Partial<TxFilters>) => void;
}) {
  const [log, setLog] = useState<TransactionItem | null>(null);
  // The period start is fixed when the filter changes, so the query key (and the request) stays stable between renders.
  const from = useMemo(() => {
    const period = PERIODS.find((p) => p.value === filters.period);
    return period ? new Date(Date.now() - period.hours * 3_600_000).toISOString() : undefined;
  }, [filters.period]);
  const query = useTransactions({ stage: filters.stage || undefined, schema: filters.schema || undefined, status: filters.status || undefined, from, page: filters.page, pageSize: PAGE_SIZE });
  const rows = (query.data ?? []).slice(0, PAGE_SIZE);
  const hasNext = (query.data?.length ?? 0) > PAGE_SIZE;

  const select = (label: string, value: string, options: Array<{ value: string; label: string }>, key: keyof TxFilters) => (
    <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
      {label}
      <select aria-label={label} value={value} onChange={(event) => onChange({ [key]: event.target.value, page: 1 })}>
        <option value="">All</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <div className="bar" style={{ gap: 12, flexWrap: 'wrap' }}>
        {select('Schema', filters.schema, schemas.map((s) => ({ value: s, label: s })), 'schema')}
        {select('Stage', filters.stage, PIPELINE_STAGES.filter((s) => s !== 'Export').map((s) => ({ value: s, label: s })), 'stage')}
        {select('Status', filters.status, STATUSES.map((s) => ({ value: s, label: s.replace(/([a-z])([A-Z])/g, '$1 $2') })), 'status')}
        {select('Period', filters.period, PERIODS.map((p) => ({ value: p.value, label: p.label })), 'period')}
      </div>

      {query.isPending ? <div className="skel" style={{ height: 120 }} aria-busy="true" /> : query.isError ? (
        <div className="card"><CardError error={query.error} onRetry={() => query.refetch()} label="Transactions" /></div>
      ) : rows.length === 0 ? (
        <p className="muted" role="status">No transactions match. Try a different filter.</p>
      ) : (
        <>
          <div className="tw">
            <table>
              <thead><tr><th>Transaction</th><th>ID</th><th>Schema</th><th>Stage</th><th>Status</th><th>Received</th><th>Actions</th></tr></thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.documentId}>
                    <td><button type="button" className="link" onClick={() => setLog(item)}>{item.displayFileName ?? item.fileName}</button></td>
                    <td className="mono" title={item.documentId}>{shortId(item.documentId)}</td>
                    <td>{item.schemaName ?? item.schema ?? '—'}</td>
                    <td>{stageOf(item)}</td>
                    <td><span className={`pill ${item.documentStatus === 'Failed' ? 'p-bad' : item.documentStatus === 'Completed' ? 'p-ok' : 'p-acc'}`}>{(item.documentStatus ?? '').replace(/([a-z])([A-Z])/g, '$1 $2')}</span></td>
                    <td>{item.uploadedAtUtc ? formatTime(item.uploadedAtUtc) : '—'}</td>
                    <td>{needsReview(item) && canReview ? <OpenForReview item={item} /> : <span className="note">View only</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bar" style={{ marginTop: 8 }}>
            <button type="button" className="btn sm" disabled={filters.page <= 1} onClick={() => onChange({ page: filters.page - 1 })}>Previous</button>
            <span className="note">Page {filters.page}</span>
            <button type="button" className="btn sm" disabled={!hasNext} onClick={() => onChange({ page: filters.page + 1 })}>Next</button>
          </div>
        </>
      )}
      {log ? <EventLogDialog documentId={log.documentId} name={log.displayFileName ?? log.fileName ?? log.documentId} onClose={() => setLog(null)} /> : null}
    </>
  );
}
