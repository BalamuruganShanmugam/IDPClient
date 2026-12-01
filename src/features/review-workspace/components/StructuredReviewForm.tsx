// Structured data form for the review workspace (S005R FR-7D.1, IDP-1004), in schema order:
// - simple fields as cards; a field that was not extracted is shown only when the schema marks it required;
// - table cells as flat cards, row by row, each labelled with its table and row ("Line Items · Row 2 · Amount");
//   a repeating group's members the same way ("Accounts · Item 2 · Account Number");
// - groups and multiple-items fields as collapsible sections, hidden when nothing in them is shown;
// - fields that match no schema field are not shown (the server leaves them out of the review scope, FR-7D.3).
import { useState, type ReactNode } from 'react';
import type { ReviewSchemaNode } from '../types/review';
import type { ReviewFieldCard } from './ExtractionReviewPanel';
import { containersOf, isNodeShown, nodeHasError, rowLabel, type FormModel, type FormNode } from '../services/reviewFormModel';

type Props = {
  model: FormModel;
  selectedFieldId?: string | null;
  hasError: (card: ReviewFieldCard) => boolean;
  renderCard: (card: ReviewFieldCard, label: string, required: boolean) => ReactNode;
};

const Required = ({ on }: { on: boolean }) => (on ? <span className="review-form__required" aria-label="required"> *</span> : null);

export function StructuredReviewForm({ model, selectedFieldId, hasError, renderCard }: Props) {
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

  const render = (node: FormNode, prefix: string | null): ReactNode => {
    if (!isNodeShown(node)) return null;
    const title = node.node.displayName || node.node.name;
    const label = prefix ? `${prefix} · ${title}` : title;
    if (node.kind === 'field') {
      if (node.field) return <div key={node.node.path}>{renderCard(node.field, label, node.node.required)}</div>;
      return (
        <article key={node.node.path} className="extraction-card extraction-card--missing extraction-card--rule-error" aria-label={`${label} not extracted`}>
          <header className="extraction-card__head"><span className="extraction-card__status">{label}<Required on /></span></header>
          <p className="muted">Not extracted. This field is required.</p>
        </article>
      );
    }
    if (node.kind === 'table') {
      // Flat cards, one per cell, row by row: no grid in the review pane.
      return (
        <div key={`${node.node.path}#rows`} className="review-form__rows">
          {node.rows.flatMap((row) => node.columns.filter((c) => row.cells[c.path]).map((column) => {
            const card = row.cells[column.path];
            return <div key={card.fieldId}>{renderCard(card, rowLabel(prefix ? `${prefix} · ${node.tableTitle}` : node.tableTitle, node.rowNoun, row.rowIndex, column.displayName || column.name), column.required)}</div>;
          }))}
        </div>
      );
    }
    const open = isOpen(node.node.path);
    const error = nodeHasError(node, hasError);
    if (node.kind === 'multiple') {
      const count = node.items.length;
      return (
        <section key={node.node.path} className="review-form__group" aria-label={`Multiple items ${title}`}>
          {header(node.node.path, open, title, `${count} value${count === 1 ? '' : 's'}`, error, node.node.required)}
          {open && <div className="review-form__children">{node.items.map((item, i) => <div key={item.fieldId}>{renderCard(item, `${label} ${i + 1}`, node.node.required)}</div>)}</div>}
        </section>
      );
    }
    return (
      <section key={node.node.path} className="review-form__group" aria-label={`Group ${title}`}>
        {header(node.node.path, open, title, node.node.multipleItems ? 'repeating group' : 'group', error, node.node.required)}
        {open && <div className="review-form__children">{node.children.map((child) => render(child, child.kind === 'table' && child.node.path === node.node.path ? prefix : label))}</div>}
      </section>
    );
  };

  return <div className="review-form" aria-label="Data form">{model.nodes.map((n) => render(n, null))}</div>;
}

export type { ReviewSchemaNode };
