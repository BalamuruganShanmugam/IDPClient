import { useEffect, useMemo, useState } from 'react';
import { useErrorLog } from '@/modules/monitoring/useMonitoringQueries';
import { CardError } from '@/modules/monitoring/components/MetricCards';
import { formatTime, shortId } from '@/modules/monitoring/format';
import { downloadErrorLogCsv } from '@/services/monitor.service';
import { errorText } from '@/services/apiClient';
import { EventLogDialog } from './EventLogDialog';
import { PERIODS } from './TransactionsTab';

const PAGE_SIZE = 25;

export type ErrorFilters = { q: string; level: string; schema: string; period: string };

/** Monitor > Errors (R8): search, Event/Schema/Period filters, event log, CSV export of the filtered list (10,000-row cap). */
export function ErrorsTab({ schemas }: { schemas: string[] }) {
  const [filters, setFilters] = useState<ErrorFilters>({ q: '', level: '', schema: '', period: '7d' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [log, setLog] = useState<{ id: string; name: string } | null>(null);
  const [exportState, setExportState] = useState<{ busy: boolean; message: string | null; tone: 'ok' | 'warn' | 'bad' }>({ busy: false, message: null, tone: 'ok' });

  // Typing filters after a short pause, so each key press is not a request.
  useEffect(() => {
    const timer = window.setTimeout(() => { setFilters((f) => ({ ...f, q: search.trim() })); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const from = useMemo(() => {
    const period = PERIODS.find((p) => p.value === filters.period) ?? PERIODS[2];
    return new Date(Date.now() - period.hours * 3_600_000).toISOString();
  }, [filters.period]);
  const serverFilter = { q: filters.q || undefined, level: filters.level || undefined, schema: filters.schema || undefined, from };
  const query = useErrorLog({ ...serverFilter, page, pageSize: PAGE_SIZE });

  const set = (patch: Partial<ErrorFilters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };

  const exportCsv = async () => {
    setExportState({ busy: true, message: null, tone: 'ok' });
    try {
      const csv = await downloadErrorLogCsv(serverFilter);
      const url = URL.createObjectURL(csv.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'error-log.csv';
      link.click();
      URL.revokeObjectURL(url);
      setExportState(csv.truncated
        ? { busy: false, message: `Export truncated: the newest 10,000 of ${csv.total.toLocaleString()} rows were exported.`, tone: 'warn' }
        : { busy: false, message: 'Export downloaded.', tone: 'ok' });
    } catch (error) {
      setExportState({ busy: false, message: `Export failed. ${errorText(error)}`, tone: 'bad' });
    }
  };

  const total = query.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="bar" style={{ gap: 12, flexWrap: 'wrap' }}>
        <input type="text" placeholder="Search by transaction ID or description" aria-label="Search errors" style={{ minWidth: 260 }} value={search} onChange={(event) => setSearch(event.target.value)} />
        <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>Event
          <select aria-label="Event" value={filters.level} onChange={(event) => set({ level: event.target.value })}>
            <option value="">All</option><option value="Error">Error</option><option value="Warning">Warning</option>
          </select>
        </label>
        <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>Schema
          <select aria-label="Schema" value={filters.schema} onChange={(event) => set({ schema: event.target.value })}>
            <option value="">All</option>{schemas.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>Period
          <select aria-label="Period" value={filters.period} onChange={(event) => set({ period: event.target.value })}>
            {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
        <span className="sp1" />
        <button type="button" className="btn" onClick={exportCsv} disabled={exportState.busy}>{exportState.busy ? 'Exporting…' : 'Export to CSV'}</button>
      </div>
      {exportState.message ? (
        <p role={exportState.tone === 'bad' ? 'alert' : 'status'} className={exportState.tone === 'bad' ? 'dn' : exportState.tone === 'warn' ? 'note' : 'up'}>{exportState.message}</p>
      ) : null}

      {query.isPending ? <div className="skel" style={{ height: 120 }} aria-busy="true" /> : query.isError ? (
        <div className="card"><CardError error={query.error} onRetry={() => query.refetch()} label="The error log" /></div>
      ) : query.data.items.length === 0 ? (
        <p className="muted" role="status">No errors or warnings match. Try a different filter.</p>
      ) : (
        <>
          <div className="tw">
            <table>
              <thead><tr><th>Date</th><th>Transaction ID</th><th>Event</th><th>Schema</th><th>Step</th><th>Description</th></tr></thead>
              <tbody>
                {query.data.items.map((item, index) => (
                  <tr key={`${item.transactionId}-${item.date}-${index}`}>
                    <td>{formatTime(item.date)}</td>
                    <td className="mono"><button type="button" className="link" title={item.transactionId} onClick={() => setLog({ id: item.transactionId, name: item.transactionName })}>{shortId(item.transactionId)}</button></td>
                    <td><span className={`pill ${item.event === 'Error' ? 'p-bad' : 'p-warn'}`}>{item.event}</span></td>
                    <td>{item.schema ?? '—'}</td>
                    <td>{item.step}</td>
                    <td>{item.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bar" style={{ marginTop: 8 }}>
            <button type="button" className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="note">Page {page} of {pages} · {total} events</span>
            <button type="button" className="btn sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}
      {log ? <EventLogDialog documentId={log.id} name={log.name} onClose={() => setLog(null)} /> : null}
    </>
  );
}
