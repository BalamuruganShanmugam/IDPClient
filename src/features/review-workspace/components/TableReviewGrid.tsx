// Table review in the Extraction pane: one grid per table field instead of one card per cell.
// The pane is narrow, so the grid never widens it: the table scrolls sideways inside its own box,
// and the row number and row status columns stay pinned at the left while the columns scroll.
import { useState, type ReactNode } from 'react';
import type { ReviewSchemaNode } from '../types/review';
import type { ReviewFieldCard } from './ExtractionReviewPanel';
import type { TableRow } from '../services/reviewFormModel';

export type CellInfo = { status: string; messages: string[]; error: boolean };
type RowFilter = 'all' | 'review';

type Props = {
  title: string;
  /** Dotted schema path of the table, sent with add/delete row. */
  tablePath: string;
  columns: ReviewSchemaNode[];
  rows: TableRow[];
  selectedFieldId?: string | null;
  /** Top "Needs Review" filter: only the rows that need review, whatever the grid's own filter says. */
  reviewOnly?: boolean;
  editable: boolean;
  saving: boolean;
  cellInfo: (card: ReviewFieldCard) => CellInfo;
  /** The editable input for one cell, built by the panel so it behaves like every other field input. */
  renderCell: (card: ReviewFieldCard, column: ReviewSchemaNode) => ReactNode;
  onSelect: (card: ReviewFieldCard) => void;
  onValidateRow: (cards: ReviewFieldCard[]) => void;
  onAddRow?: (tablePath: string) => void;
  /** `rowIndex` is the row's stored number (kept after deletes); `position` is the number shown, counted 1..n. */
  onDeleteRow?: (tablePath: string, rowIndex: number, position: number) => void;
};

/** Row confidence = 0.6 x lowest cell + 0.4 x average cell; table confidence = the lowest row (same formula as the server). */
export function rowConfidencePct(cells: number[]): number {
  if (cells.length === 0) return 0;
  const mean = cells.reduce((a, b) => a + b, 0) / cells.length;
  return 0.6 * Math.min(...cells) + 0.4 * mean;
}
export function tableConfidencePct(rows: number[][]): number {
  const filled = rows.filter((r) => r.length > 0);
  return filled.length === 0 ? 0 : Math.round(Math.min(...filled.map(rowConfidencePct)));
}

export type RowState = 'ok' | 'review' | 'error';

export function rowState(cards: ReviewFieldCard[], missingRequired: boolean, cellInfo: (card: ReviewFieldCard) => CellInfo): RowState {
  const infos = cards.map(cellInfo);
  if (missingRequired || infos.some((i) => i.messages.length > 0)) return 'error';
  if (infos.some((i) => i.error || i.status === 'NeedsReview')) return 'review';
  return 'ok';
}

/** Rows of a table that are not OK. The grid and the "Needs Review" filter both use this, so they always agree. */
export function pendingRowCount(columns: ReviewSchemaNode[], rows: TableRow[], cellInfo: (card: ReviewFieldCard) => CellInfo): number {
  return rows.filter((row) => {
    const cards = columns.map((c) => row.cells[c.path]).filter(Boolean);
    const missing = columns.some((c) => c.required && !(row.cells[c.path]?.fieldValue ?? '').trim());
    return rowState(cards, missing, cellInfo) !== 'ok';
  }).length;
}

const STATE_TEXT: Record<RowState, { icon: string; label: string }> = {
  ok: { icon: '✓', label: 'OK' },
  review: { icon: '⚠', label: 'Review' },
  error: { icon: '✕', label: 'Error' },
};

export function TableReviewGrid({ title, tablePath, columns, rows, reviewOnly = false, selectedFieldId, editable, saving, cellInfo, renderCell, onSelect, onValidateRow, onAddRow, onDeleteRow }: Props) {
  const canEditRows = editable && !saving;
  const [filter, setFilter] = useState<RowFilter>('all');
  const hasValue = (card?: ReviewFieldCard) => Boolean(card && (card.fieldValue ?? '').trim());
  const states = rows.map((row, position) => {
    const cards = columns.map((c) => row.cells[c.path]).filter(Boolean);
    const missing = columns.some((c) => c.required && !hasValue(row.cells[c.path]));
    return { row, position: position + 1, cards, state: rowState(cards, missing, cellInfo), missing };
  });
  const tableConfidence = tableConfidencePct(states.map((s) => s.cards.map((c) => c.confidencePct)));
  const tableLevel = tableConfidence >= 90 ? 'high' : tableConfidence >= 70 ? 'medium' : 'low';
  const needing = states.filter((s) => s.state !== 'ok').length;
  const shown = filter === 'all' && !reviewOnly ? states : states.filter((s) => s.state !== 'ok');
  const selectedRow = states.find((s) => s.cards.some((c) => c.fieldId === selectedFieldId));
  const selectedMessages = selectedRow ? selectedRow.cards.flatMap((c) => cellInfo(c).messages) : [];

  return (
    <section className="review-table" aria-label={`${title} table`}>
      <header className="review-table__head">
        <span className="review-table__summary">
          <span className={`extraction-card__confidence extraction-card__confidence--${tableLevel}`}>Table Confidence: {tableConfidence}%</span>
          <span className={`extraction-card__status-text extraction-card__status-text--${needing || rows.length === 0 ? 'warn' : 'ok'}`}>
            Status: {rows.length === 0 ? 'No rows extracted' : needing ? `${needing} row(s) need review` : 'All rows OK'}
          </span>
        </span>
        {editable && !saving && states.some((s) => s.cards.some((c) => cellInfo(c).status === 'NeedsReview')) ? (
          <button type="button" className="secondary-button review-table__validate-all"
            onClick={() => onValidateRow(states.flatMap((s) => s.cards))}>
            Validate all
          </button>
        ) : null}
        {canEditRows && onAddRow ? (
          <button type="button" className="secondary-button review-table__add-row" onClick={() => onAddRow(tablePath)}>+ Add row</button>
        ) : null}
        {reviewOnly ? null : <span className="review-table__filters" role="group" aria-label={`${title} row filter`}>
          {(['all', 'review'] as const).map((key) => (
            <button key={key} type="button" aria-pressed={filter === key}
              className={`extraction-panel__filter${filter === key ? ' extraction-panel__filter--active' : ''}`}
              onClick={() => setFilter(key)}>
              {key === 'all' ? 'All rows' : 'Needs review'}
            </button>
          ))}
        </span>}
      </header>
      <div className="review-table__scroll" role="region" aria-label={`${title} rows, scroll sideways for more columns`} tabIndex={0}>
        <table className="review-table__grid">
          <thead>
            <tr>
              <th scope="col" className="review-table__pin review-table__pin--no">#</th>
              {columns.map((c) => (
                <th key={c.path} scope="col" title={c.displayName || c.name}>
                  {c.displayName || c.name}{c.required ? <span className="review-form__required" aria-label="required"> *</span> : null}
                </th>
              ))}
              <th scope="col" className="review-table__status-col"><span className="sr-only">Row status</span></th>
              {onDeleteRow ? <th scope="col" className="review-table__delete-col"><span className="sr-only">Delete row</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr><td colSpan={columns.length + 2 + (onDeleteRow ? 1 : 0)} className="muted review-table__empty">{rows.length === 0 ? 'No rows were extracted.' : 'No rows need review.'}</td></tr>
            ) : shown.map(({ row, position, cards, state }) => {
              const active = cards.some((c) => c.fieldId === selectedFieldId);
              const canValidate = editable && !saving && cards.some((c) => cellInfo(c).status === 'NeedsReview');
              return (
                <tr key={row.rowIndex} className={`review-table__row review-table__row--${state}${active ? ' review-table__row--selected' : ''}`}>
                  <th scope="row" className="review-table__pin review-table__pin--no">{position}</th>
                  {columns.map((c) => {
                    const card = row.cells[c.path];
                    if (!card) return <td key={c.path} className={`review-table__cell${c.required ? ' review-table__cell--missing' : ''}`}><span className="muted">{c.required ? 'Missing' : '—'}</span></td>;
                    const info = cellInfo(card);
                    const low = card.confidencePct < 70;
                    return (
                      <td key={c.path} data-field-id={card.fieldId} title={`Confidence ${card.confidencePct}%`}
                        className={`review-table__cell${info.messages.length ? ' review-table__cell--error' : low || info.status === 'NeedsReview' ? ' review-table__cell--review' : ''}${info.status === 'Corrected' ? ' review-table__cell--corrected' : ''}${card.fieldId === selectedFieldId ? ' review-table__cell--selected' : ''}`}
                        onClick={() => onSelect(card)}>
                        {renderCell(card, c)}
                      </td>
                    );
                  })}
                  <td className="review-table__status-col">
                    {canValidate ? (
                      <button type="button" className="review-table__accept" aria-label={`Accept row ${position}`} title="Accept row" onClick={() => onValidateRow(cards)}>✓</button>
                    ) : (
                      <span className={`review-table__state review-table__state--${state}`}><span aria-hidden="true">{STATE_TEXT[state].icon}</span> {STATE_TEXT[state].label}</span>
                    )}
                  </td>
                  {onDeleteRow ? (
                    <td className="review-table__delete-col">
                      {canEditRows ? (
                        <button type="button" className="review-table__delete" aria-label={`Delete row ${position}`} title="Delete row"
                          onClick={() => onDeleteRow(tablePath, row.rowIndex, position)}>✕</button>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="review-table__detail" aria-live="polite">
        {selectedRow
          ? (selectedMessages.length ? selectedMessages.map((m) => <span key={m} className="review-workspace__field-error">{m} </span>) : `Row ${selectedRow.position}: no rule errors.`)
          : 'Select a cell to see it on the document.'}
      </p>
    </section>
  );
}
