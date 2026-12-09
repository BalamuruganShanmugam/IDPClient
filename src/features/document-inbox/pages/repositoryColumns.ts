// Column plan for the Documents grid. Widths are percentages of the grid and MUST total exactly 100: a plan that sums
// to more makes the table wider than its container, and the header (a separate, scroll-synced table) then drifts away
// from the data cells. Alignment is explicit per column, so the header text and the cell text start at the same edge.

export type RepositoryColumnKey = 'name' | 'type' | 'schema' | 'source' | 'status' | 'export' | 'confidence' | 'created' | 'updated' | 'actions';
export type ColumnAlign = 'Left' | 'Center' | 'Right';

// "actions" holds the row's Reprocess or Retry Export button. Schemas are not versioned, so there is no Version column.
export const REPOSITORY_COLUMNS: ReadonlyArray<{ key: RepositoryColumnKey; width: number; align: ColumnAlign }> = [
  { key: 'name', width: 19, align: 'Left' },
  { key: 'type', width: 8, align: 'Left' },
  { key: 'schema', width: 12, align: 'Left' },
  { key: 'source', width: 10, align: 'Left' },
  { key: 'status', width: 14, align: 'Left' },
  { key: 'confidence', width: 9, align: 'Center' },
  { key: 'created', width: 8, align: 'Left' },
  { key: 'updated', width: 8, align: 'Left' },
  { key: 'actions', width: 12, align: 'Right' },
];

// Plan used when the Export column is shown. Also totals exactly 100.
export const REPOSITORY_COLUMNS_WITH_EXPORT: typeof REPOSITORY_COLUMNS = [
  { key: 'name', width: 15, align: 'Left' },
  { key: 'type', width: 7, align: 'Left' },
  { key: 'schema', width: 11, align: 'Left' },
  { key: 'source', width: 9, align: 'Left' },
  { key: 'status', width: 13, align: 'Left' },
  { key: 'export', width: 10, align: 'Left' },
  { key: 'confidence', width: 8, align: 'Center' },
  { key: 'created', width: 7, align: 'Left' },
  { key: 'updated', width: 7, align: 'Left' },
  { key: 'actions', width: 13, align: 'Right' },
];

const planFor = (withExport: boolean) => (withExport ? REPOSITORY_COLUMNS_WITH_EXPORT : REPOSITORY_COLUMNS);
export const columnWidth = (key: RepositoryColumnKey, withExport = false) => `${planFor(withExport).find((c) => c.key === key)!.width}%`;
export const columnAlign = (key: RepositoryColumnKey, withExport = false) => planFor(withExport).find((c) => c.key === key)!.align;

// Minimum pixel width per column so columns never collapse or overlap. Columns share the full container width first; the grid scrolls horizontally only below the sum of these minimums.
const MIN_WIDTHS: Record<RepositoryColumnKey, number> = { name: 180, type: 95, schema: 135, source: 135, status: 165, export: 125, confidence: 110, created: 105, updated: 105, actions: 190 };
export const columnMinWidth = (key: RepositoryColumnKey) => MIN_WIDTHS[key];
export const REPOSITORY_GRID_MIN_WIDTH = Object.values(MIN_WIDTHS).reduce((a, b) => a + b, 0);
