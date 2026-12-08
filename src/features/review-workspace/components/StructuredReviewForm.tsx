// Structured data form for the review workspace (S005R FR-7D.1, IDP-1004), in schema order:
// - simple fields as cards; a field that was not extracted is shown only when the schema marks it required;
// - tables as one grid each (TableReviewGrid) that scrolls sideways inside the pane;
// - groups as collapsible sections, hidden when nothing in them is shown;
// - fields that match no schema field are not shown (the server leaves them out of the review scope, FR-7D.3).
import { useState, type ReactNode } from 'react';
import type { ReviewSchemaNode } from '../types/review';
import type { ReviewFieldCard } from './ExtractionReviewPanel';
import { TableReviewGrid, pendingRowCount, type CellInfo } from './TableReviewGrid';
import { containersOf, isNodeShown, nodeHasError, type FormModel, type FormNode } from '../services/reviewFormModel';

type Props = {
  model: FormModel;
  selectedFieldId?: string | null;
  hasError: (card: ReviewFieldCard) => boolean;
  /** "Needs Review" filter: keeps the form's structure but shows only fields and table rows that need review. */
  onlyNeedsReview?: (card: ReviewFieldCard) => boolean;
  renderCard: (card: ReviewFieldCard, label: string, required: boolean) => ReactNode;
  /** Rule messages that concern a schema field with no extracted value, so the reviewer sees why it is flagged. */
  messagesForNode?: (node: ReviewSchemaNode) => Array<{ text: string; failed: boolean }>;
  /** Table review: the grid in place of one card per cell. */
  table: {
    editable: boolean;
    saving: boolean;
    cellInfo: (card: ReviewFieldCard) => CellInfo;
    renderCell: (card: ReviewFieldCard, column: ReviewSchemaNode) => ReactNode;
    onSelect: (card: ReviewFieldCard) => void;
    onValidateRow: (cards: ReviewFieldCard[]) => void;
    onAddRow?: (tablePath: string) => void;
    onDeleteRow?: (tablePath: string, rowIndex: number, position: number) => void;
  };
};

const Required = ({ on }: { on: boolean }) => (on ? <span className="review-form__required" aria-label="required"> *</span> : null);

export function StructuredReviewForm({ model, selectedFieldId, hasError, onlyNeedsReview, renderCard, table, messagesForNode = () => [] }: Props) {
  // Open/closed choices the operator made; groups start open. A section holding the selected field is always open.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const forcedOpen = new Set(selectedFieldId ? containersOf(model, selectedFieldId) : []);
  const isOpen = (key: string) => forcedOpen.has(key) || (toggled[key] ?? true);

  const header = (key: string, open: boolean, title: string, detail: string, error: boolean, required: boolean) => (
    <button
      type="button"
      className={`review-form__toggle${error ? ' review-form__toggle--error' : ''}`}
      aria-expanded={open}
      onClick={() => setToggled((t) => ({ ...t, [key]: !open }))}
    >
      <span aria-hidden="true">{open ? '▾' : '▸'}</span> <span className="review-form__name">{title}</span><Required on={required} />
      <span className="muted review-form__detail"> {detail}</span>
      {error ? <span className="review-form__error-flag"> · Has errors</span> : null}
    </button>
  );

  // With the filter on, a node is shown only when it holds something pending.
  const pending = (node: FormNode): boolean => {
    if (!onlyNeedsReview) return true;
    if (node.kind === 'field') return node.field ? onlyNeedsReview(node.field) : node.node.required;
    if (node.kind === 'table') return pendingRowCount(node.columns, node.rows, table.cellInfo) > 0;
    return node.children.some(pending);
  };

  const render = (node: FormNode, prefix: string | null): ReactNode => {
    if (!isNodeShown(node) || !pending(node)) return null;
    const title = node.node.displayName || node.node.name;
    const label = prefix ? `${prefix} · ${title}` : title;
    if (node.kind === 'field') {
      if (node.field) return <div key={node.node.path}>{renderCard(node.field, label, node.node.required)}</div>;
      const notes = messagesForNode(node.node);
      const required = node.node.required;
      return (
        <article key={node.node.path} className={`extraction-card extraction-card--missing${required || notes.some((n) => n.failed) ? ' extraction-card--rule-error' : ''}`} aria-label={`${label} not extracted`}>
          <header className="extraction-card__head"><span className="extraction-card__status">{label}<Required on={required} /></span></header>
          <input className="extraction-card__input" aria-label={`${label} value`} value="" readOnly />
          <p className="muted">Not extracted.{required ? ' This field is required.' : ''}</p>
          {notes.map((n) => <span key={n.text} className={n.failed ? 'review-workspace__field-error extraction-card__rule-message' : 'muted extraction-card__rule-message extraction-card__rule-message--not-evaluated'}>{n.failed ? n.text : `Not evaluated: ${n.text}`}</span>)}
        </article>
      );
    }
    if (node.kind === 'table') {
      const tableTitle = prefix ? `${prefix} · ${node.tableTitle}` : node.tableTitle;
      const open = isOpen(node.node.path);
      return (
        <section key={`${node.node.path}#rows`} className="review-form__group" aria-label={`Table ${node.tableTitle}`}>
          {header(node.node.path, open, node.tableTitle, 'table', nodeHasError(node, hasError), node.node.required)}
          {open && (
            <div className="review-form__children">
              <TableReviewGrid title={tableTitle} tablePath={node.node.path} columns={node.columns} rows={node.rows} reviewOnly={Boolean(onlyNeedsReview)} selectedFieldId={selectedFieldId} {...table} />
            </div>
          )}
        </section>
      );
    }
    const open = isOpen(node.node.path);
    const error = nodeHasError(node, hasError);
    return (
      <section key={node.node.path} className="review-form__group" aria-label={`Group ${title}`}>
        {header(node.node.path, open, title, 'group', error, node.node.required)}
        {open && <div className="review-form__children">{node.children.map((child) => render(child, child.kind === 'table' && child.node.path === node.node.path ? prefix : label))}</div>}
      </section>
    );
  };

  return <div className="review-form" aria-label="Data form">{model.nodes.map((n) => render(n, null))}</div>;
}

export type { ReviewSchemaNode };
