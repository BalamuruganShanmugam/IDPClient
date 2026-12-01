// Structured data form for the review workspace, following ABBYY Vantage Manual Review (S005R FR-7D.1):
// - tables are grids, one row per table row, collapsed when nothing in them needs checking (click or Space opens them);
// - empty columns are hidden by ABBYY's rule, and a column menu shows or hides columns ("Always show all columns");
// - groups are collapsible sections whose name turns red when a field inside has an error; repeating groups show their
//   simple members as a grid, one row per group item;
// - multiple-items fields list their values; required fields carry an asterisk;
// - arrow keys move between table cells, Tab/Shift+Tab between elements.
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import type { ReviewSchemaNode } from '../types/review';
import { confidenceLevel, type ReviewFieldCard } from './ExtractionReviewPanel';
import { containersOf, nodeHasError, visibleColumns, type FormModel, type FormNode } from '../services/reviewFormModel';

type Props = {
  model: FormModel;
  selectedFieldId?: string | null;
  editable: boolean;
  saving: boolean;
  hasError: (card: ReviewFieldCard) => boolean;
  errorText: (card: ReviewFieldCard) => string | null;
  renderCard: (card: ReviewFieldCard, label: string, required: boolean) => ReactNode;
  onSelect: (card: ReviewFieldCard) => void;
  onChange: (card: ReviewFieldCard, value: string) => void;
};

const Required = ({ on }: { on: boolean }) => (on ? <span className="review-form__required" aria-label="required"> *</span> : null);

function moveInGrid(event: KeyboardEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const row = Number(input.dataset.row);
  const col = Number(input.dataset.col);
  const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
  const atEnd = input.selectionStart === input.value.length;
  const delta: Record<string, [number, number] | null> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: atStart ? [0, -1] : null,
    ArrowRight: atEnd ? [0, 1] : null,
  };
  const step = delta[event.key];
  if (!step) return;
  const next = input.closest('table')?.querySelector<HTMLInputElement>(`input[data-row="${row + step[0]}"][data-col="${col + step[1]}"]`);
  if (next) {
    event.preventDefault();
    next.focus();
  }
}

export function StructuredReviewForm({ model, selectedFieldId, editable, saving, hasError, errorText, renderCard, onSelect, onChange }: Props) {
  // Open/closed choices the operator made; anything not chosen follows the default (tables open only when they hold an error).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [alwaysShowAll, setAlwaysShowAll] = useState<Record<string, boolean>>({});
  const [hiddenColumns, setHiddenColumns] = useState<Record<string, string[]>>({});
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const forcedOpen = new Set(selectedFieldId ? containersOf(model, selectedFieldId) : []);

  const isOpen = (key: string, byDefault: boolean) => forcedOpen.has(key) || (toggled[key] ?? byDefault);
  const toggle = (key: string, current: boolean) => setToggled((t) => ({ ...t, [key]: !current }));

  const header = (key: string, open: boolean, title: string, detail: string, error: boolean, required = false) => (
    <button
      type="button"
      className={`review-form__toggle${error ? ' review-form__toggle--error' : ''}`}
      aria-expanded={open}
      onClick={() => toggle(key, open)}
    >
      <span aria-hidden="true">{open ? '▾' : '▸'}</span> <span className="review-form__name">{title}</span><Required on={required} />
      <span className="muted review-form__detail"> {detail}</span>
      {error ? <span className="review-form__error-flag"> · Has errors</span> : null}
    </button>
  );

  const renderTable = (node: Extract<FormNode, { kind: 'table' }>, key: string, title: string) => {
    const error = nodeHasError(node, hasError);
    const open = isOpen(key, error);
    const hidden = new Set(hiddenColumns[key] ?? []);
    const columns = visibleColumns(node.columns, node.rows, { alwaysShowAll: Boolean(alwaysShowAll[key]), hidden, hasError });
    const rows = node.rows.length;
    return (
      <section key={key} className="review-form__table" aria-label={`Table ${title}`}>
        <div className="review-form__table-head">
          {header(key, open, title, `${rows} row${rows === 1 ? '' : 's'}`, error, node.node.required)}
          {open && (
            <span className="review-form__menu">
              <button type="button" className="secondary-button" aria-expanded={menuOpen === key} aria-label={`Columns of ${title}`} onClick={() => setMenuOpen(menuOpen === key ? null : key)}>Columns</button>
              {menuOpen === key && (
                <div role="group" aria-label={`Column display for ${title}`} className="review-form__menu-panel">
                  {node.columns.map((c) => (
                    <label key={c.path}>
                      <input
                        type="checkbox"
                        aria-label={`Show column ${c.displayName}`}
                        checked={!hidden.has(c.path)}
                        onChange={(e) => setHiddenColumns((h) => ({ ...h, [key]: e.target.checked ? (h[key] ?? []).filter((p) => p !== c.path) : [...(h[key] ?? []), c.path] }))}
                      /> {c.displayName}
                    </label>
                  ))}
                  <label>
                    <input type="checkbox" aria-label="Always show all columns" checked={Boolean(alwaysShowAll[key])} onChange={(e) => setAlwaysShowAll((a) => ({ ...a, [key]: e.target.checked }))} /> Always show all columns
                  </label>
                </div>
              )}
            </span>
          )}
        </div>
        {open && (rows === 0 ? <p className="muted review-form__empty">No rows were extracted.</p> : (
          <div className="review-form__grid-wrap">
            <table className="review-form__grid" aria-label={`${title} rows`}>
              <thead>
                <tr><th scope="col">#</th>{columns.map((c) => <th key={c.path} scope="col">{c.displayName}<Required on={c.required} /></th>)}</tr>
              </thead>
              <tbody>
                {node.rows.map((row, r) => (
                  <tr key={row.rowIndex}>
                    <th scope="row">{row.rowIndex}</th>
                    {columns.map((column, c) => {
                      const card = row.cells[column.path];
                      if (!card) return <td key={column.path} className={`review-form__cell review-form__cell--empty${column.required ? ' review-form__cell--error' : ''}`}>—</td>;
                      const message = errorText(card);
                      const cellError = hasError(card) || (column.required && !(card.fieldValue ?? '').trim());
                      return (
                        <td
                          key={column.path}
                          data-field-id={card.fieldId}
                          className={`review-form__cell review-form__cell--${confidenceLevel(card.confidencePct)}${cellError ? ' review-form__cell--error' : ''}${card.fieldId === selectedFieldId ? ' review-form__cell--selected' : ''}${card.isDirty ? ' review-form__cell--dirty' : ''}`}
                          title={`Field Confidence ${card.confidencePct}%${message ? ` · ${message}` : ''}`}
                        >
                          <input
                            data-field-input={card.fieldId}
                            data-row={r}
                            data-col={c}
                            aria-label={`${title} row ${row.rowIndex} ${column.displayName} value`}
                            aria-invalid={cellError}
                            value={card.fieldValue ?? ''}
                            readOnly={!editable}
                            disabled={saving}
                            onFocus={() => onSelect(card)}
                            onKeyDown={moveInGrid}
                            onChange={(e) => onChange(card, e.target.value)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>
    );
  };

  const render = (node: FormNode): ReactNode => {
    const title = node.node.displayName || node.node.name;
    if (node.kind === 'field') {
      if (node.field) return <div key={node.node.path}>{renderCard(node.field, title, node.node.required)}</div>;
      return (
        <article key={node.node.path} className={`extraction-card extraction-card--missing${node.node.required ? ' extraction-card--rule-error' : ''}`} aria-label={`${title} not extracted`}>
          <header className="extraction-card__head"><span className="extraction-card__status">{title}<Required on={node.node.required} /></span></header>
          <p className="muted">Not extracted.{node.node.required ? ' This field is required.' : ''}</p>
        </article>
      );
    }
    if (node.kind === 'table') return renderTable(node, `${node.node.path}#table`, title);
    const error = nodeHasError(node, hasError);
    const open = isOpen(node.node.path, true);
    if (node.kind === 'multiple') {
      const count = node.items.length;
      return (
        <section key={node.node.path} className="review-form__group" aria-label={`Multiple items ${title}`}>
          {header(node.node.path, open, title, `${count} value${count === 1 ? '' : 's'}`, error, node.node.required)}
          {open && (count === 0
            ? <p className="muted review-form__empty">No values were extracted.</p>
            : <div className="review-form__children">{node.items.map((item, i) => <div key={item.fieldId}>{renderCard(item, `${title} ${i + 1}`, node.node.required)}</div>)}</div>)}
        </section>
      );
    }
    return (
      <section key={node.node.path} className="review-form__group" aria-label={`Group ${title}`}>
        {header(node.node.path, open, title, node.node.multipleItems ? 'repeating group' : 'group', error, node.node.required)}
        {open && <div className="review-form__children">{node.children.map((child) => (child.kind === 'table' && child.node.path === node.node.path ? renderTable(child, `${node.node.path}#table`, `${title} items`) : render(child)))}</div>}
      </section>
    );
  };

  return (
    <div className="review-form" aria-label="Data form">
      {model.nodes.map(render)}
      {model.unplaced.length > 0 && (
        <section className="review-form__group" aria-label="Other fields">
          {header('#other', isOpen('#other', true), 'Other fields', 'not in the schema', model.unplaced.some(hasError))}
          {isOpen('#other', true) && <div className="review-form__children">{model.unplaced.map((card) => <div key={card.fieldId}>{renderCard(card, card.fieldName, false)}</div>)}</div>}
        </section>
      )}
    </div>
  );
}

export type { ReviewSchemaNode };
