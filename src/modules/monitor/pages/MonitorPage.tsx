import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '@/store/hooks';
import { canAccess } from '@/app/access/roleAccess';
import { useMonitorOverview } from '@/modules/monitoring/useMonitoringQueries';
import { OverviewTab } from '../components/OverviewTab';
import { TransactionsTab, type TxFilters } from '../components/TransactionsTab';
import { ErrorsTab } from '../components/ErrorsTab';

type Tab = 'overview' | 'transactions' | 'errors';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'errors', label: 'Errors' },
];

/** Monitor (S-011): Overview by default; the tab and the Transactions filters live in the URL (R7.2). */
export function MonitorPage() {
  const [params, setParams] = useSearchParams();
  const user = useAppSelector((state) => state.auth.user);
  const canReview = canAccess(user, 'review');
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview') as Tab;
  const overview = useMonitorOverview();
  const schemas = (overview.data?.rows ?? []).filter((r) => r.kind === 'Process').map((r) => r.schemaName);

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
      if (value === '' || (key === 'page' && value === 1)) merged.delete(key);
      else merged.set(key, String(value));
    });
    setParams(merged);
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>Monitor</h1>
          <p className="sub">Live health of every document type and transaction.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Monitor tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => update({ tab: t.id === 'overview' ? '' : t.id })}>{t.label}</button>
        ))}
      </div>

      {tab === 'overview' ? <OverviewTab onOpenSchema={(schema) => update({ tab: 'transactions', schema, stage: '', status: '', period: '', page: 1 })} /> : null}
      {tab === 'transactions' ? <TransactionsTab filters={filters} schemas={schemas} canReview={canReview} onChange={(next) => update(next as Record<string, string | number>)} /> : null}
      {tab === 'errors' ? <ErrorsTab schemas={schemas} /> : null}
    </>
  );
}
