import { AppCard } from '@/shared/components/Shell';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import type { ProcessingStatusPageModel } from '../types';

export function ProcessingMetricsGrid({ metrics }: { metrics: ProcessingStatusPageModel['metrics'] }) {
  return (
    <AppCard>
      <div className="processing-metrics">
        <div className="processing-metrics__header">
          <div>
            <p className="eyebrow">Status metrics</p>
            <h3>Quality and validation summary</h3>
          </div>
        </div>
        <div className="processing-metrics__grid">
          {metrics.map((metric) => (
            <section key={metric.key} className="processing-metrics__item">
              <span className="muted">{metric.label}</span>
              <div className="processing-metrics__value-row">
                <strong>{metric.value}</strong>
                <Badge tone={metric.tone}>{metric.tone}</Badge>
              </div>
            </section>
          ))}
        </div>
      </div>
    </AppCard>
  );
}
