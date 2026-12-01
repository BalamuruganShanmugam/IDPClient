import type { ReactNode } from 'react';
import { Annotation } from '@syncfusion/ej2-react-pdfviewer';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { ConfidenceBadge } from '../../components/ConfidenceIndicator';
import { AppPage } from '@/shared/components/Shell';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import { EmptyState } from '@/shared/components/StateViews';
import type { ReviewWorkspaceExtractionFieldDto } from '../../models';
import { formatBusinessFieldName, formatConfidenceLabel, formatFieldValue } from './workspaceHelpers';

export function ReviewWorkspaceSkeleton() {
  return (
    <AppPage>
      <div className="review-station review-station--loading" aria-busy="true">
        <div className="review-station__hero panel">
          <div className="review-station__hero-copy">
            <div className="review-station__skeleton review-station__skeleton--title" />
            <div className="review-station__skeleton review-station__skeleton--line" />
          </div>
          <div className="review-station__hero-actions">
            <div className="review-station__skeleton review-station__skeleton--pill" />
          </div>
        </div>

        <div className="review-station__layout">
          <section className="panel review-station__viewer-panel">
            <div className="review-station__skeleton review-station__skeleton--section" />
            <div className="review-station__skeleton review-station__skeleton--viewer" />
          </section>
          <section className="panel review-station__details-panel">
            <div className="review-station__skeleton review-station__skeleton--section" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="review-station__field-card review-station__field-card--skeleton">
                <div className="review-station__skeleton review-station__skeleton--line" />
                <div className="review-station__skeleton review-station__skeleton--input" />
              </div>
            ))}
          </section>
        </div>
      </div>
    </AppPage>
  );
}

export function ReviewFieldCard({
  fieldId,
  field,
  selected,
  accentColor,
  onSelect,
}: {
  fieldId: string;
  field: ReviewWorkspaceExtractionFieldDto;
  selected: boolean;
  accentColor: string;
  onSelect: () => void;
}) {
  const isLowConfidence = field.confidence < 70;
  const fieldLabel = formatBusinessFieldName(field.fieldName);

  return (
    <button
      type="button"
      className={`review-station__field-card${selected ? ' review-station__field-card--active' : ''}`}
      onClick={onSelect}
      aria-pressed={selected}
      data-review-field-id={fieldId}
      style={{ borderColor: accentColor }}
    >
      <div className="review-station__field-card-head">
        <div className="review-station__field-copy">
          <span className="review-station__field-label">{fieldLabel}</span>
          <span className="review-station__field-meta">Source page {field.pageNumber}</span>
        </div>
        <ConfidenceBadge value={field.confidence} label={`${field.fieldName} confidence`} />
      </div>

      <div className="review-station__field-value">{formatFieldValue(field.fieldValue)}</div>

      {isLowConfidence ? (
        <p className="review-station__field-hint">Low confidence. Verify against the source document.</p>
      ) : null}
    </button>
  );
}

export function SelectedFieldDetails({ field, accentColor }: { field: ReviewWorkspaceExtractionFieldDto | null; accentColor?: string; }) {
  if (!field) {
    return <EmptyState title="No field selected" description="Select a business field to review its value and source highlight." />;
  }

  const fieldLabel = formatBusinessFieldName(field.fieldName);

  return (
    <section className="review-station__selected-field" aria-label="Selected field details" style={accentColor ? { borderColor: accentColor } : undefined}>
      <div className="review-station__details-header">
        <div>
          <div className="review-station__pane-title">Field details</div>
          <h2>{fieldLabel}</h2>
        </div>
        <Badge tone={field.locationMetadata ? 'success' : 'warning'}>{field.locationMetadata ? 'Annotation ready' : 'Annotation unavailable'}</Badge>
      </div>

      <dl className="review-station__selected-grid">
        <div>
          <dt>Field Confidence</dt>
          <dd><Badge tone={formatConfidenceLabel(field.confidence)}>{field.confidence}%</Badge></dd>
        </div>
        <div>
          <dt>Value</dt>
          <dd>{formatFieldValue(field.fieldValue)}</dd>
        </div>
        <div>
          <dt>Source page</dt>
          <dd>{field.pageNumber}</dd>
        </div>
        <div>
          <dt>Validation status</dt>
          <dd>{field.validationStatus}</dd>
        </div>
      </dl>

      {field.confidence < 70 ? <p className="review-station__selected-note">Low confidence. Verify against the source document.</p> : null}
    </section>
  );
}

export function ReviewMobileTabs({ viewer, extraction }: { viewer: React.ReactNode; extraction: React.ReactNode; }) {
  return (
    <div className="review-station__mobile-tabs panel">
      <TabComponent heightAdjustMode="Auto">
        <TabItemsDirective>
          <TabItemDirective header={{ text: 'Viewer' }} content={viewer} />
          <TabItemDirective header={{ text: 'Extracted Fields' }} content={extraction} />
        </TabItemsDirective>
      </TabComponent>
    </div>
  );
}
