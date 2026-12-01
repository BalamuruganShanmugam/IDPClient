import { Badge } from '@/shared/components/SyncfusionWrappers';
import { ConfidenceBadge } from './ConfidenceIndicator';
import type { SelectedFieldState } from '../store/reviewWorkspaceSelectionSlice';
import type { HighlightDescriptor } from '../services/HighlightService';

type SelectedFieldInspectorProps = {
  selectedField: SelectedFieldState | null;
  highlight: HighlightDescriptor | null;
};

export function SelectedFieldInspector({ selectedField, highlight }: SelectedFieldInspectorProps) {
  return (
    <section className="review-workspace__inspector panel card" aria-label="Selected field details">
      <div className="review-workspace__section-header">
        <div>
          <h2>Selected Field Details</h2>
          <p className="muted">Read-only field inspection for validation.</p>
        </div>
        <Badge tone={highlight?.available ? 'success' : 'warning'}>{highlight?.available ? 'Highlight ready' : 'Highlight unavailable'}</Badge>
      </div>
      {selectedField ? (
        <dl className="review-workspace__summary-grid review-workspace__summary-grid--compact">
          <div><dt>Field Name</dt><dd>{selectedField.fieldName}</dd></div>
          <div><dt>Field Value</dt><dd>{selectedField.fieldValue || 'Unavailable'}</dd></div>
          <div><dt>Confidence</dt><dd><ConfidenceBadge value={selectedField.confidence} label="Selected field confidence" /></dd></div>
          <div><dt>Page</dt><dd>{selectedField.pageNumber}</dd></div>
          <div><dt>Validation Status</dt><dd>{selectedField.validationStatus}</dd></div>
          <div><dt>Extraction Source</dt><dd>{selectedField.source ?? 'Unavailable'}</dd></div>
          <div><dt>Highlight</dt><dd>{highlight?.available ? 'Available' : 'Not available'}</dd></div>
          <div><dt>Location</dt><dd>{selectedField.boundingBoxReference ?? 'Unavailable'}</dd></div>
        </dl>
      ) : (
        <p className="muted">Select a field to inspect its extraction metadata and highlight state.</p>
      )}
    </section>
  );
}
