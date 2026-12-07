// Groups extracted table cells back into tables so the document view can show a table as a table, with the same rows as review.
// The server sends where review places each field (schemaPath "Table.Column" and rowIndex); that is used when present. Otherwise
// (older servers) cells are read from their names: "Table.Column" (row 1) and "Table.Column (n)" (row n), and, as in review, the
// same name stored several times without a number is a row per occurrence, in extraction order.

export type TableCell<T> = { field: T; row: number };
export type FieldTable<T> = { name: string; columns: string[]; rows: Array<{ row: number; cells: Record<string, T | undefined> }> };
export type FieldListItem<T> = { kind: 'field'; field: T } | { kind: 'table'; table: FieldTable<T> };

type Placed = { fieldName: string; schemaPath?: string | null; rowIndex?: number | null };

const CELL = /^(?<table>.+)\.(?<column>[^.]+?)(?:\s*\((?<n>\d+)\))?$/;

function parse(name: string) {
  const m = CELL.exec(name.trim());
  if (!m?.groups) return null;
  return { table: m.groups.table, column: m.groups.column.trim(), row: m.groups.n ? Number(m.groups.n) : null };
}

/** The table cell a field is, from review's placement; null when review does not put it in a table row. */
function placedCell(field: Placed) {
  if (!field.schemaPath || field.rowIndex == null) return null;
  const dot = field.schemaPath.lastIndexOf('.');
  if (dot <= 0) return null;
  return { table: field.schemaPath.slice(0, dot), column: field.schemaPath.slice(dot + 1), row: field.rowIndex };
}

/** A dotted name is a table only when a row number is given or a column repeats; otherwise it is an ordinary nested field. */
export function groupTableFields<T extends Placed>(fields: T[]): Array<FieldListItem<T>> {
  const placedByServer = fields.some((f) => Boolean(f.schemaPath));
  const occurrences = new Map<string, number>();
  const parsed = fields.map((field) => {
    if (placedByServer) return { field, cell: placedCell(field) };
    const cell = parse(field.fieldName);
    if (!cell) return { field, cell: null };
    const key = `${cell.table}\u0000${cell.column}`;
    const seen = (occurrences.get(key) ?? 0) + 1;
    occurrences.set(key, seen);
    return { field, cell: { ...cell, row: cell.row ?? seen } };
  });

  const stats = new Map<string, { rows: Set<number>; cells: number }>();
  parsed.forEach(({ cell }) => {
    if (!cell) return;
    const s = stats.get(cell.table) ?? { rows: new Set<number>(), cells: 0 };
    s.rows.add(cell.row);
    s.cells += 1;
    stats.set(cell.table, s);
  });
  // Review placement is authoritative; from names, a table needs a second row (or a repeated column).
  const isTable = (name: string) => { const s = stats.get(name); return Boolean(s && (placedByServer || s.rows.size > 1 || [...s.rows].some((r) => r > 1))); };

  const items: Array<FieldListItem<T>> = [];
  const tables = new Map<string, FieldTable<T>>();
  parsed.forEach(({ field, cell }) => {
    if (!cell || !isTable(cell.table)) { items.push({ kind: 'field', field }); return; }
    let table = tables.get(cell.table);
    if (!table) {
      table = { name: cell.table, columns: [], rows: [] };
      tables.set(cell.table, table);
      items.push({ kind: 'table', table });
    }
    if (!table.columns.includes(cell.column)) table.columns.push(cell.column);
    let row = table.rows.find((r) => r.row === cell.row);
    if (!row) { row = { row: cell.row, cells: {} }; table.rows.push(row); }
    row.cells[cell.column] = field;
  });
  tables.forEach((t) => t.rows.sort((a, b) => a.row - b.row));
  return items;
}
