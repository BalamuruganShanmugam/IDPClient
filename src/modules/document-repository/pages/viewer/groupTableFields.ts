// Extracted table cells arrive as flat fields named "Table.Column" (row 1) and "Table.Column (n)" (row n).
// This groups them back into tables so the document view can show a table as a table.

export type TableCell<T> = { field: T; row: number };
export type FieldTable<T> = { name: string; columns: string[]; rows: Array<{ row: number; cells: Record<string, T | undefined> }> };
export type FieldListItem<T> = { kind: 'field'; field: T } | { kind: 'table'; table: FieldTable<T> };

const CELL = /^(?<table>.+)\.(?<column>[^.]+?)(?:\s*\((?<n>\d+)\))?$/;

function parse(name: string) {
  const m = CELL.exec(name.trim());
  if (!m?.groups) return null;
  return { table: m.groups.table, column: m.groups.column.trim(), row: m.groups.n ? Number(m.groups.n) : 1 };
}

/** A dotted name is a table only when a row number is given or a column repeats; otherwise it is an ordinary nested field. */
export function groupTableFields<T extends { fieldName: string }>(fields: T[]): Array<FieldListItem<T>> {
  const parsed = fields.map((field) => ({ field, cell: parse(field.fieldName) }));
  const stats = new Map<string, { numbered: boolean; seen: Set<string>; repeats: boolean }>();
  parsed.forEach(({ cell }) => {
    if (!cell) return;
    const s = stats.get(cell.table) ?? { numbered: false, seen: new Set(), repeats: false };
    if (cell.row > 1) s.numbered = true;
    const key = `${cell.column}#${cell.row}`;
    if (s.seen.has(key)) s.repeats = true;
    s.seen.add(key);
    stats.set(cell.table, s);
  });
  const isTable = (name: string) => { const s = stats.get(name); return Boolean(s && (s.numbered || s.repeats)); };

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
