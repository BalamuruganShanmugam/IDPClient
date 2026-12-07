// Column plan for the Documents grid. Widths are percentages of the grid and MUST total exactly 100: a plan that sums
// to more makes the table wider than its container, and the header (a separate, scroll-synced table) then drifts away
// from the data cells. Alignment is explicit per column, so the header text and the cell text start at the same edge.

export type RepositoryColumnKey = 'name' | 'type' | 'schema' | 'version' | 'status' | 'export' | 'confidence' | 'pages' | 'created' | 'updated' | 'actions';
export type ColumnAlign = 'Left' | 'Center' | 'Right';

// "actions" holds the row's Reprocess or Retry Export button.
export const REPOSITORY_COLUMNS: ReadonlyArray<{ key: RepositoryColumnKey; width: number; align: ColumnAlign }> = [
  { key: 'name', width: 18, align: 'Left' },
  { key: 'type', width: 8, align: 'Left' },
  { key: 'schema', width: 14, align: 'Left' },
  { key: 'version', width: 6, align: 'Left' },
  { key: 'status', width: 10, align: 'Left' },
  { key: 'confidence', width: 11, align: 'Center' },
  { key: 'pages', width: 5, align: 'Center' },
  { key: 'created', width: 10, align: 'Left' },
  { key: 'updated', width: 10, align: 'Left' },
  { key: 'actions', width: 8, align: 'Center' },
];

// Plan used when the Export column is shown. Also totals exactly 100.
export const REPOSITORY_COLUMNS_WITH_EXPORT: typeof REPOSITORY_COLUMNS = [
  { key: 'name', width: 16, align: 'Left' },
  { key: 'type', width: 7, align: 'Left' },
  { key: 'schema', width: 13, align: 'Left' },
  { key: 'version', width: 6, align: 'Left' },
  { key: 'status', width: 9, align: 'Left' },
  { key: 'export', width: 10, align: 'Left' },
  { key: 'confidence', width: 10, align: 'Center' },
  { key: 'pages', width: 5, align: 'Center' },
  { key: 'created', width: 8, align: 'Left' },
  { key: 'updated', width: 8, align: 'Left' },
  { key: 'actions', width: 8, align: 'Center' },
];

const planFor = (withExport: boolean) => (withExport ? REPOSITORY_COLUMNS_WITH_EXPORT : REPOSITORY_COLUMNS);
export const columnWidth = (key: RepositoryColumnKey, withExport = false) => `${planFor(withExport).find((c) => c.key === key)!.width}%`;
export const columnAlign = (key: RepositoryColumnKey, withExport = false) => planFor(withExport).find((c) => c.key === key)!.align;

// Minimum pixel width per column so columns never collapse or overlap. Columns share the full container width first; the grid scrolls horizontally only below the sum of these minimums.
const MIN_WIDTHS: Record<RepositoryColumnKey, number> = { name: 200, type: 100, schema: 150, version: 80, status: 120, export: 130, confidence: 110, pages: 70, created: 110, updated: 110, actions: 130 };
export const columnMinWidth = (key: RepositoryColumnKey) => MIN_WIDTHS[key];
export const REPOSITORY_GRID_MIN_WIDTH = Object.values(MIN_WIDTHS).reduce((a, b) => a + b, 0);
