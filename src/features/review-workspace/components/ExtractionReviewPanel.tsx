// S-004R Review Workspace modernization: card-based extraction review panel (25% sidebar).
// Replaces the five-column grid: search + filters, editable cards, confidence dot, status badge,
// page number in the card details. Selecting a card drives viewer navigation/highlight.
import { useEffect, useMemo, useRef, useState } from 'react';
import { FIELD_REVIEW_PRESENTATION, toFieldReviewStatus, type FieldReviewStatus } from '../fieldReview/fieldReview';
import type { ReviewSchemaNode, ReviewValidationIssue } from '../types/review';
import { buildFormModel, errorSequence, formOrder, hasFormatError, isNotEvaluated, issueFieldNames, issueIsReviewable, issuesFor, nextError, reviewableFields, schemaFieldKeys } from '../services/reviewFormModel';
import { StructuredReviewForm } from './StructuredReviewForm';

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
  /** Place on the schema (FR-7D.1). Absent or null: shown with the other fields. */
  schemaPath?: string | null;
  rowIndex?: number | null;
  required?: boolean;
  /** REQ-3: the document's own label for this field, shown when it differs from the field's label. */
  sourceLabel?: string | null;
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
  onCommit,
  onReopen,
  onAddRow,
  onDeleteRow,
  structure = [],
  issues = [],
  highlightFailedFields = true,
}: {
  fields: ReviewFieldCard[];
  /** Schema structure (ABBYY-style data form). Empty: the flat card list. */
  structure?: ReviewSchemaNode[];
  /** Rule errors from the server, listed under the data form. */
  issues?: ReviewValidationIssue[];
  /** Schema setting: mark the fields that fail a rule. Off: issues are listed only. */
  highlightFailedFields?: boolean;
  loading?: boolean;
  selectedFieldId?: string | null;
  editable: boolean;
  saving: boolean;
  fieldErrors?: Record<string, string>;
  onSelect: (field: ReviewFieldCard) => void;
  onChange: (field: ReviewFieldCard, value: string) => void;
  /** V1 Validate action: the reviewer confirms the extracted value is correct. */
  /** The reviewer finished editing a value (focus left it, or Enter): the moment rules are re-checked, not on every keystroke. */
  onCommit?: () => void;
  onValidate?: (field: ReviewFieldCard) => void;
  /** Called when the reviewer chooses Edit on a validated field, so an unsaved validation can be withdrawn. */
  onReopen?: (field: ReviewFieldCard) => void;
  /** Table row operations; the page saves them with the draft. Without them the grid cannot add or delete rows. */
  onAddRow?: (tablePath: string) => void;
  onDeleteRow?: (tablePath: string, rowIndex: number, position: number) => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  // A validated field is read-only until the reviewer chooses Edit on it.
  const [reopened, setReopened] = useState<Set<string>>(new Set());
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [focusRequest, setFocusRequest] = useState<{ id: string; seq: number } | null>(null);

  // With a schema, only its fields are reviewed (FR-7D.3); fields outside it are not shown, searched or counted.
  const shown = useMemo(() => reviewableFields(fields, structure), [fields, structure]);
  const model = useMemo(() => buildFormModel(structure, shown), [structure, shown]);
  const ordered = useMemo(() => (structure.length > 0 ? formOrder(model) : shown), [structure.length, model, shown]);
  // A rule about a field nobody can see or fill is a schema design problem; reviewers are not shown it.
  const schemaKeys = useMemo(() => schemaFieldKeys(structure), [structure]);
  // A rule that could not run because a field it reads was not extracted is not shown at all (it is not a failure and never blocks).
  const evaluated = useMemo(() => issues.filter((i) => !isNotEvaluated(i) && issueIsReviewable(i, ordered, schemaKeys)), [issues, ordered, schemaKeys]);
  const reviewable = evaluated;
  // Only error-severity rules mark a field and count as something to fix; warnings are listed apart and never block.
  const ruleErrors = useMemo(() => evaluated.filter((i) => String(i.severity).toLowerCase() === 'error'), [evaluated]);
  const ruleWarnings = useMemo(() => evaluated.filter((i) => String(i.severity).toLowerCase() !== 'error'), [evaluated]);
  const marked = highlightFailedFields ? ruleErrors : [];
  const sequence = useMemo(() => errorSequence(ordered, marked, (f) =>
    Boolean(fieldErrors[f.fieldId] ?? fieldErrors[f.fieldName]) || (Boolean(f.required) && !(f.fieldValue ?? '').trim())), [ordered, marked, fieldErrors]);
  const ruleMessages = (field: ReviewFieldCard) => issuesFor(field, marked).map((i) => i.message);
  const hasError = (field: ReviewFieldCard) => hasFormatError(field) || ruleMessages(field).length > 0 || Boolean(fieldErrors[field.fieldId] ?? fieldErrors[field.fieldName]);
  const structured = structure.length > 0 && (filter === 'all' || filter === 'needsReview') && !search.trim();
  // "Needs Review": status, rule or save error, or an empty required value.
  const needsReview = (f: ReviewFieldCard) => matches(f, 'needsReview') || hasError(f) || (Boolean(f.required) && !(f.fieldValue ?? '').trim());

  // ABBYY navigation: format errors first, then rule errors, in data-form order.
  const goTo = (field: ReviewFieldCard) => {
    onSelect(field);
    setFocusRequest((r) => ({ id: field.fieldId, seq: (r?.seq ?? 0) + 1 }));
  };
  useEffect(() => {
    if (!focusRequest || !listRef.current) return;
    const input = listRef.current.querySelector<HTMLInputElement>(`[data-field-input="${focusRequest.id}"]`);
    input?.focus();
  }, [focusRequest]);
  // Every field the rule reads that is on the form, so the reviewer can jump to any of them (Subtotal, Tax and Total).
  const issueTargets = (issue: ReviewValidationIssue) => ordered.filter((f) => issuesFor(f, [issue]).length > 0);
  // One card per severity: the reviewer message leads, the field it concerns follows and links to it.
  const renderIssues = (title: string, tone: 'error' | 'warning' | 'neutral', list: ReviewValidationIssue[]) => (
    <section className={`rule-issues rule-issues--${tone}`} aria-label={title}>
      <h3 className="rule-issues__title">
        <span className="rule-issues__icon" aria-hidden="true">{tone === 'error' ? '!' : tone === 'warning' ? 'i' : '?'}</span>
        {title}
        <span className="rule-issues__count">{list.length}</span>
      </h3>
      <ul className="rule-issues__list">
        {list.map((issue, i) => {
          const targets = issueTargets(issue);
          return (
            <li key={`${issue.ruleId}-${issue.fieldName}-${i}`} className="rule-issues__item">
              <span className="rule-issues__message">{issue.message}</span>
              {targets.length > 0
                ? targets.map((target) => <button key={target.fieldId} type="button" className="rule-issues__field" onClick={() => goTo(target)} aria-label={`${issue.message} - go to ${target.fieldName}`}>{target.fieldName}</button>)
                : <span className="rule-issues__field rule-issues__field--static">{issueFieldNames(issue)[0]}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
  // In the flat list (search or filter), a table cell says which table and row it belongs to.
  const pathLabel = (field: ReviewFieldCard) => (field.schemaPath && field.rowIndex ? `${field.schemaPath.split('.').slice(0, -1).join('.') || field.schemaPath} · Row ${field.rowIndex}` : null);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return shown.filter((f) => matches(f, filter)
      && (!term || f.fieldName.toLowerCase().includes(term) || (f.fieldValue ?? '').toLowerCase().includes(term)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, filter, search, issues, fieldErrors]);

  // Viewer -> Extraction: bring the selected card into view (works for first/middle/last of long lists).
  useEffect(() => {
    if (!selectedFieldId || !listRef.current) return;
    const el = Array.from(listRef.current.querySelectorAll<HTMLElement>('[data-field-id]'))
      .find((node) => node.dataset.fieldId === selectedFieldId);
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedFieldId, visible]);


  function renderCard(field: ReviewFieldCard, label: string, required: boolean) {
      const level = confidenceLevel(field.confidencePct);
      const status = resolveFieldStatus(field);
      const badge = FIELD_REVIEW_PRESENTATION[status];
      const error = fieldErrors[field.fieldId] ?? fieldErrors[field.fieldName];
      const selected = selectedFieldId === field.fieldId;
      const rules = ruleMessages(field);
      const missingRequired = required && !(field.fieldValue ?? '').trim();
      const context = structured ? null : pathLabel(field);
      return (
        <article
          key={field.fieldId}
          data-field-id={field.fieldId}
          className={`extraction-card extraction-card--${status.toLowerCase()}${selected ? ' extraction-card--selected' : ''}${field.isDirty ? ' extraction-card--dirty' : ''}${rules.length > 0 || missingRequired ? ' extraction-card--rule-error' : ''}`}
          onClick={() => onSelect(field)}
        >
          <header className="extraction-card__head">
            <span className={`extraction-card__status extraction-card__status--${badge.tone}`} title={badge.label}>
              <span aria-hidden="true">{badge.icon}</span> {label}
              {required ? <span className="review-form__required" aria-label="required"> *</span> : null}
            </span>
            {context ? <span className="muted extraction-card__context">{context}</span> : null}
            {field.sourceLabel && field.sourceLabel !== label
              ? <span className="muted extraction-card__context" title={`On the document this field is labelled "${field.sourceLabel}".`}>Document label: {field.sourceLabel}</span>
              : null}
          </header>
          <p className="extraction-card__label muted">Value</p>
          <input
            className="extraction-card__input"
            aria-label={`${field.fieldName} value`}
            value={field.fieldValue ?? ''}
            readOnly={!editable || (status === 'Validated' && !reopened.has(field.fieldId))}
            disabled={saving}
            aria-invalid={Boolean(error) || rules.length > 0 || missingRequired}
            data-field-input={field.fieldId}
            ref={(node) => { inputRefs.current[field.fieldId] = node; }}
            onFocus={() => onSelect(field)}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onChange(field, e.target.value)}
            onBlur={() => onCommit?.()}
            onKeyDown={(e) => { if (e.key === 'Enter') onCommit?.(); }}
          />
          {error ? <span className="review-workspace__field-error" role="alert">{error}</span> : null}
          {rules.map((message) => <span key={message} className="review-workspace__field-error extraction-card__rule-message">{message}</span>)}
          {missingRequired && rules.length === 0 ? <span className="review-workspace__field-error extraction-card__rule-message">This field is required.</span> : null}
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
          {editable && status === 'Validated' && !reopened.has(field.fieldId) ? (
            <div className="extraction-card__actions">
              <button
                type="button"
                className="secondary-button"
                disabled={saving}
                aria-label={`Edit ${field.fieldName}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setReopened((current) => new Set(current).add(field.fieldId));
                  onReopen?.(field);
                  onSelect(field);
                  setFocusRequest((r) => ({ id: field.fieldId, seq: (r?.seq ?? 0) + 1 }));
                }}
              >
                Edit
              </button>
            </div>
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
  }

  // A table cell is a bare input inside the grid; it follows the same read-only, error and focus rules as a card input.
  function renderTableCell(field: ReviewFieldCard, column: ReviewSchemaNode) {
    const status = resolveFieldStatus(field);
    const error = fieldErrors[field.fieldId] ?? fieldErrors[field.fieldName];
    const rules = ruleMessages(field);
    const missingRequired = column.required && !(field.fieldValue ?? '').trim();
    return (
      <input
        className="review-table__input"
        aria-label={`${column.displayName || column.name}, row ${field.rowIndex ?? ''}`}
        value={field.fieldValue ?? ''}
        readOnly={!editable || (status === 'Validated' && !reopened.has(field.fieldId))}
        disabled={saving}
        aria-invalid={Boolean(error) || rules.length > 0 || missingRequired}
        title={rules[0] ?? error ?? undefined}
        data-field-input={field.fieldId}
        ref={(node) => { inputRefs.current[field.fieldId] = node; }}
        onFocus={() => onSelect(field)}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={() => {
          if (status === 'Validated' && !reopened.has(field.fieldId)) {
            setReopened((current) => new Set(current).add(field.fieldId));
            onReopen?.(field);
          }
        }}
        onChange={(e) => onChange(field, e.target.value)}
      />
    );
  }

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
        <div className="extraction-panel__errors-bar">
          <span className="muted" aria-live="polite">{sequence.length === 0 ? 'No errors left to fix.' : `${sequence.length} field${sequence.length === 1 ? '' : 's'} to fix`}</span>
          <button
            type="button"
            className="secondary-button"
            disabled={sequence.length === 0}
            onClick={() => { const next = nextError(sequence, selectedFieldId); if (next) goTo(next); }}
          >
            Next error
          </button>
        </div>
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
        ) : visible.length === 0 && !structured ? (
          <p className="muted extraction-panel__empty">No fields match the current search or filter.</p>
        ) : structured ? (
          <StructuredReviewForm
            model={model}
            selectedFieldId={selectedFieldId}
            hasError={hasError}
            onlyNeedsReview={filter === 'needsReview' ? needsReview : undefined}
            renderCard={(field, label, required) => renderCard(field, label, required)}
            messagesForNode={(node) => {
              const keys = schemaFieldKeys([{ ...node, children: [] }]);
              return reviewable
                .filter((i) => issueFieldNames(i).some((n) => keys.has(n.replace(/[^A-Za-z0-9]/g, '').toLowerCase())))
                .map((i) => ({ text: i.message, failed: highlightFailedFields && String(i.severity).toLowerCase() === 'error' }));
            }}
            table={{
              editable,
              saving,
              cellInfo: (card) => ({ status: resolveFieldStatus(card), messages: ruleMessages(card), error: hasError(card) }),
              renderCell: renderTableCell,
              onSelect,
              onAddRow,
              onDeleteRow,
              onValidateRow: (cards) => cards.filter((c) => resolveFieldStatus(c) === 'NeedsReview').forEach((c) => onValidate?.(c)),
            }}
          />
        ) : visible.map((field) => renderCard(field, field.fieldName, Boolean(field.required)))}
      </div>
      {/* === Phase 2 - Rules Feature (Reserved for future release) === */}
      {/* {ruleErrors.length > 0 && renderIssues('Rule Errors', 'error', ruleErrors)} */}
      {/* {ruleWarnings.length > 0 && renderIssues('Rule Warnings', 'warning', ruleWarnings)} */}
      {/* === End Phase 2 - Rules Feature === */}
    </section>
  );
}
