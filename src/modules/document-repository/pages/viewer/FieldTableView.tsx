import type { FieldTable } from './groupTableFields';

type Cell = { id: string; fieldValue?: string | null; confidence: number };

/** An extracted table shown as a table; clicking a cell selects its field (and so its box on the document). */
export function FieldTableView<T extends Cell>({ table, selectedId, onSelect }: { table: FieldTable<T>; selectedId?: string; onSelect: (field: T) => void }) {
  return (
    <section className="document-viewer__table" aria-label={`${table.name} table`}>
      <h3 className="document-viewer__table-title">{table.name} <span className="muted">· {table.rows.length} row(s)</span></h3>
      <div className="review-table__scroll" role="region" aria-label={`${table.name} rows, scroll sideways for more columns`} tabIndex={0}>
        <table className="review-table__grid">
          <thead>
            <tr>
              <th scope="col" className="review-table__pin review-table__pin--no">#</th>
              {table.columns.map((c) => <th key={c} scope="col">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, position) => (
              <tr key={row.row} className="review-table__row">
                <th scope="row" className="review-table__pin review-table__pin--no">{position + 1}</th>
                {table.columns.map((c) => {
                  const cell = row.cells[c];
                  if (!cell) return <td key={c} className="review-table__cell"><span className="muted">—</span></td>;
                  const low = cell.confidence < 70;
                  return (
                    <td key={c} data-field-id={cell.id} title={`Confidence ${cell.confidence}%`}
                      className={`review-table__cell${low ? ' review-table__cell--review' : ''}${cell.id === selectedId ? ' review-table__cell--selected' : ''}`}>
                      <button type="button" className="document-viewer__cell-button" aria-pressed={cell.id === selectedId} onClick={() => onSelect(cell)}>
                        {cell.fieldValue || <span className="muted">Unavailable</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
