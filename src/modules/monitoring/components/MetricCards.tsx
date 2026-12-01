import type { ReactNode } from 'react';
import { errorText } from '@/services/apiClient';
import type { Delta } from '../format';

/** Inline per-card error with Retry (R1.4): never hides the rest of the page. */
export function CardError({ error, onRetry, label }: { error: unknown; onRetry: () => void; label: string }) {
  return (
    <div role="alert" className="muted" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <span>{label} could not load. {errorText(error)}</span>
      <button type="button" className="btn sm" onClick={onRetry}>Retry</button>
    </div>
  );
}

export function SkeletonKpi() {
  return (
    <div className="card kpi" aria-busy="true" data-testid="kpi-skeleton">
      <div className="skel" style={{ width: '50%', marginBottom: 10 }} />
      <div className="skel" style={{ height: 22, width: '35%', marginBottom: 10 }} />
      <div className="skel" style={{ width: '60%' }} />
    </div>
  );
}

export function KpiCard({ label, value, delta, note, title }: { label: string; value: string; delta?: Delta | null; note?: ReactNode; title?: string }) {
  return (
    <div className="card kpi" title={title}>
      <div className="l">{label}</div>
      <div className="v">{value}</div>
      {delta ? <div className={`d ${delta.tone === 'flat' ? '' : delta.tone}`} data-tone={delta.tone}>{delta.text}</div> : null}
      {note ? <div className="d" style={{ color: 'var(--muted)' }}>{note}</div> : null}
    </div>
  );
}

/** A card whose body is loading, failed, empty or ready (R10.4). */
export function ChartCard({ title, loading, error, empty, emptyText, onRetry, children }: {
  title: ReactNode;
  loading: boolean;
  error: unknown;
  empty: boolean;
  emptyText: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  let body: ReactNode;
  if (loading) body = <div className="skel" style={{ height: 110 }} aria-busy="true" />;
  else if (error) body = <CardError error={error} onRetry={onRetry} label="This chart" />;
  else if (empty) body = <p className="muted" role="status">{emptyText}</p>;
  else body = children;
  return (
    <div className="card">
      <h2>{title}</h2>
      {body}
    </div>
  );
}
