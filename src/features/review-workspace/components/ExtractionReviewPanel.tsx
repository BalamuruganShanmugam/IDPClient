// S-004R Review Workspace modernization: card-based extraction review panel (25% sidebar).
// Replaces the five-column grid: search + filters, editable cards, confidence dot, status badge,
// page number in the card details. Selecting a card drives viewer navigation/highlight.
import { useEffect, useMemo, useRef, useState } from 'react';
import { FIELD_REVIEW_PRESENTATION, toFieldReviewStatus, type FieldReviewStatus } from '../fieldReview/fieldReview';

export type ReviewFieldCard = {
  fieldId: string;
  fieldName: string;
  fieldValue: string | null;
  confidencePct: number;
  pageNumber: number | null;
  validationStatusLabel: string;
  /** V1 field review status; derived from validationStatusLabel when a caller does not supply it. */
  reviewStatus?: FieldReviewStatus;
  reviewReason?: string | null;
  originalValue?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  isDirty: boolean;
  hasLocation: boolean;
  locationMetadata: { pageNumber: number; x: number; y: number; width: number; height: number } | null;
};

type FilterKey = 'all' | 'needsReview' | 'lowConfidence' | 'modified' | 'validated';

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'All Fields' },
  { key: 'needsReview', label: 'Needs Review' },
  { key: 'lowConfidence', label: 'Low Field Confidence' },
  { key: 'modified', label: 'Modified' },
  { key: 'validated', label: 'Validated' },
];

/** High >= 90, Medium 70-89, Low < 70. */
export function confidenceLevel(pct: number): 'high' | 'medium' | 'low' {
  if (pct >= 90) return 'high';
  if (pct >= 70) return 'medium';
  return 'low';
}

const CONFIDENCE_ICON = { high: '🟢', medium: '🟡', low: '🔴' } as const;

export function resolveFieldStatus(field: ReviewFieldCard): FieldReviewStatus {
  // A locally edited field is Corrected even before the draft is saved.
  if (field.isDirty) return 'Corrected';
  return field.reviewStatus ?? toFieldReviewStatus(field.validationStatusLabel);
}

function matches(field: ReviewFieldCard, filter: FilterKey) {
  const status = resolveFieldStatus(field);
  switch (filter) {
    case 'needsReview': return status === 'NeedsReview';
    case 'lowConfidence': return field.confidencePct < 70;
    case 'modified': return status === 'Corrected';
    case 'validated': return status === 'Validated' || status === 'AutoAccepted';
    default: return true;
  }
}

export function ExtractionReviewPanel({
  fields,
  loading = false,
  selectedFieldId,
  editable,
  saving,
  fieldErrors = {},
  onSelect,
  onChange,
  onValidate,
}: {
  fields: ReviewFieldCard[];
  loading?: boolean;
  selectedFieldId?: string | null;
  editable: boolean;
  saving: boolean;
  fieldErrors?: Record<string, string>;
  onSelect: (field: ReviewFieldCard) => void;
  onChange: (field: ReviewFieldCard, value: string) => void;
  /** V1 Validate action: the reviewer confirms the extracted value is correct. */
  onValidate?: (field: ReviewFieldCard) => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return fields.filter((f) => matches(f, filter)
      && (!term || f.fieldName.toLowerCase().includes(term) || (f.fieldValue ?? '').toLowerCase().includes(term)));
  }, [fields, filter, search]);

  // Viewer -> Extraction: bring the selected card into view (works for first/middle/last of long lists).
  useEffect(() => {
    if (!selectedFieldId || !listRef.current) return;
    const el = Array.from(listRef.current.querySelectorAll<HTMLElement>('[data-field-id]'))
      .find((node) => node.dataset.fieldId === selectedFieldId);
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedFieldId, visible]);

  return (
    <section className="extraction-panel" aria-label="Extraction fields">
      <div className="extraction-panel__tools">
        <h2 className="extraction-panel__title">Extraction Fields</h2>
        <input
          type="search"
          className="extraction-panel__search"
          placeholder="Search extracted fields..."
          aria-label="Search extracted fields"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="extraction-panel__filters" role="group" aria-label="Field filters">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              className={`extraction-panel__filter${filter === f.key ? ' extraction-panel__filter--active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="extraction-panel__list" ref={listRef}>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="extraction-card extraction-card--skeleton" aria-hidden="true" />)
        ) : visible.length === 0 ? (
          <p className="muted extraction-panel__empty">No fields match the current search or filter.</p>
        ) : visible.map((field) => {
          const level = confidenceLevel(field.confidencePct);
          const status = resolveFieldStatus(field);
          const badge = FIELD_REVIEW_PRESENTATION[status];
          const error = fieldErrors[field.fieldId] ?? fieldErrors[field.fieldName];
          const selected = selectedFieldId === field.fieldId;
          return (
            <article
              key={field.fieldId}
              data-field-id={field.fieldId}
              className={`extraction-card extraction-card--${status.toLowerCase()}${selected ? ' extraction-card--selected' : ''}${field.isDirty ? ' extraction-card--dirty' : ''}`}
              onClick={() => onSelect(field)}
            >
              <header className="extraction-card__head">
                <span className={`extraction-card__status extraction-card__status--${badge.tone}`} title={badge.label}>
                  <span aria-hidden="true">{badge.icon}</span> {field.fieldName}
                </span>
              </header>
              <p className="extraction-card__label muted">Value</p>
              <input
                className="extraction-card__input"
                aria-label={`${field.fieldName} value`}
                value={field.fieldValue ?? ''}
                readOnly={!editable}
                disabled={saving}
                aria-invalid={Boolean(error)}
                ref={(node) => { inputRefs.current[field.fieldId] = node; }}
                onFocus={() => onSelect(field)}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onChange(field, e.target.value)}
              />
              {error ? <span className="review-workspace__field-error" role="alert">{error}</span> : null}
              {status === 'Corrected' && field.originalValue !== undefined && field.originalValue !== field.fieldValue ? (
                <p className="extraction-card__original muted">Original: <span>{field.originalValue || '—'}</span></p>
              ) : null}
              <footer className="extraction-card__meta">
                <span className={`extraction-card__confidence extraction-card__confidence--${level}`} aria-label={`Field Confidence ${field.confidencePct}%`}>
                  <span aria-hidden="true">{CONFIDENCE_ICON[level]}</span> Field Confidence: {field.confidencePct}%
                </span>
                <span className={`extraction-card__status-text extraction-card__status-text--${badge.tone}`}>Status: {badge.label}</span>
                {field.pageNumber ? <span className="muted" title="Source page">Page {field.pageNumber}</span> : null}
              </footer>
              {field.reviewReason && status === 'NeedsReview' ? (
                <p className="extraction-card__reason">Reason: {field.reviewReason}</p>
              ) : null}
              {field.reviewedBy ? (
                <p className="extraction-card__reviewed muted">
                  Reviewed by {field.reviewedBy}{field.reviewedAt ? ` on ${new Date(field.reviewedAt).toLocaleString()}` : ''}
                </p>
              ) : null}
              {editable && status === 'NeedsReview' ? (
                <div className="extraction-card__actions">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={saving || !onValidate}
                    aria-label={`Validate ${field.fieldName}`}
                    onClick={(e) => { e.stopPropagation(); onValidate?.(field); }}
                  >
                    Validate
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={saving}
                    aria-label={`Edit ${field.fieldName}`}
                    onClick={(e) => { e.stopPropagation(); onSelect(field); inputRefs.current[field.fieldId]?.focus(); }}
                  >
                    Edit
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
