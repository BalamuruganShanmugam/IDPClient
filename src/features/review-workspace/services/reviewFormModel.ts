// Data form model for the review workspace, following ABBYY Vantage Manual Review: the schema's tables are grids, groups are
// sections, multiple-items fields are value lists, and every field keeps its place in the schema (S005R FR-7D.1).
import type { ReviewSchemaNode, ReviewValidationIssue } from '../types/review';
import type { ReviewFieldCard } from '../components/ExtractionReviewPanel';
import { toFieldReviewStatus } from '../fieldReview/fieldReview';

export type TableRow = { rowIndex: number; cells: Record<string, ReviewFieldCard> };

export type FormNode =
  | { kind: 'field'; node: ReviewSchemaNode; field: ReviewFieldCard | null }
  | { kind: 'multiple'; node: ReviewSchemaNode; items: ReviewFieldCard[] }
  /** A table, or the simple members of a repeating group (one row per group item). */
  | { kind: 'table'; node: ReviewSchemaNode; columns: ReviewSchemaNode[]; rows: TableRow[] }
  | { kind: 'group'; node: ReviewSchemaNode; children: FormNode[] };

export type FormModel = { nodes: FormNode[]; unplaced: ReviewFieldCard[] };

const byRow = (a: ReviewFieldCard, b: ReviewFieldCard) => (a.rowIndex ?? 0) - (b.rowIndex ?? 0);

function rowsOf(columns: ReviewSchemaNode[], placed: Map<string, ReviewFieldCard[]>): TableRow[] {
  const rows = new Map<number, TableRow>();
  for (const column of columns) {
    for (const card of placed.get(column.path) ?? []) {
      const index = card.rowIndex ?? 1;
      const row = rows.get(index) ?? { rowIndex: index, cells: {} };
      row.cells[column.path] = card;
      rows.set(index, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.rowIndex - b.rowIndex);
}

export function buildFormModel(structure: ReviewSchemaNode[], fields: ReviewFieldCard[]): FormModel {
  const known = new Set<string>();
  const collect = (nodes: ReviewSchemaNode[]) => nodes.forEach((n) => { known.add(n.path); collect(n.children); });
  collect(structure);
  const placed = new Map<string, ReviewFieldCard[]>();
  const unplaced: ReviewFieldCard[] = [];
  for (const field of fields) {
    if (field.schemaPath && known.has(field.schemaPath)) placed.set(field.schemaPath, [...(placed.get(field.schemaPath) ?? []), field]);
    else unplaced.push(field);
  }

  const toNode = (node: ReviewSchemaNode): FormNode => {
    if (node.kind === 'table') return { kind: 'table', node, columns: node.children, rows: rowsOf(node.children, placed) };
    if (node.kind === 'multiple') return { kind: 'multiple', node, items: [...(placed.get(node.path) ?? [])].sort(byRow) };
    if (node.kind === 'group') {
      const simple = node.children.filter((c) => c.kind === 'field');
      const nested = node.children.filter((c) => c.kind !== 'field').map(toNode);
      const children: FormNode[] = node.multipleItems
        ? [...(simple.length > 0 ? [{ kind: 'table' as const, node: { ...node, children: simple }, columns: simple, rows: rowsOf(simple, placed) }] : []), ...nested]
        : [...simple.map(toNode), ...nested];
      return { kind: 'group', node, children };
    }
    // A field extracted more than once without being a repeating field keeps its first value here; the rest are listed with the other fields.
    const cards = placed.get(node.path) ?? [];
    unplaced.push(...cards.slice(1));
    return { kind: 'field', node, field: cards[0] ?? null };
  };
  const nodes = structure.map(toNode);
  return { nodes, unplaced };
}

/** Every field card in data-form order: the order an operator moves through the form. */
export function formOrder(model: FormModel): ReviewFieldCard[] {
  const out: ReviewFieldCard[] = [];
  const visit = (node: FormNode) => {
    if (node.kind === 'field') { if (node.field) out.push(node.field); }
    else if (node.kind === 'multiple') out.push(...node.items);
    else if (node.kind === 'table') node.rows.forEach((row) => node.columns.forEach((c) => { if (row.cells[c.path]) out.push(row.cells[c.path]); }));
    else node.children.forEach(visit);
  };
  model.nodes.forEach(visit);
  out.push(...model.unplaced);
  return out;
}

const compact = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

/** The rule issues that name this field: by extracted name, or by schema path or leaf name for placed fields. */
export function issuesFor(field: ReviewFieldCard, issues: ReviewValidationIssue[]): ReviewValidationIssue[] {
  const keys = new Set([compact(field.fieldName)]);
  if (field.schemaPath && field.rowIndex == null) {
    keys.add(compact(field.schemaPath));
    keys.add(compact(field.schemaPath.split('.').pop() ?? ''));
  }
  return issues.filter((issue) => keys.has(compact(issue.fieldName)));
}

/** ABBYY "format error": a value the operator still has to check (low confidence, missing or not yet reviewed). */
export function hasFormatError(field: ReviewFieldCard): boolean {
  // Same rule as the panel's resolveFieldStatus: a local edit counts as corrected.
  if (field.isDirty) return false;
  return (field.reviewStatus ?? toFieldReviewStatus(field.validationStatusLabel)) === 'NeedsReview';
}

/** ABBYY order: every format error in form order first, then every rule error in form order. */
export function errorSequence(ordered: ReviewFieldCard[], issues: ReviewValidationIssue[]): ReviewFieldCard[] {
  const format = ordered.filter(hasFormatError);
  const rule = ordered.filter((f) => !hasFormatError(f) && issuesFor(f, issues).length > 0);
  return [...format, ...rule];
}

/** The next error after the selected field, wrapping to the first; null when nothing is left to fix. */
export function nextError(sequence: ReviewFieldCard[], selectedFieldId?: string | null): ReviewFieldCard | null {
  if (sequence.length === 0) return null;
  const at = sequence.findIndex((f) => f.fieldId === selectedFieldId);
  return sequence[(at + 1) % sequence.length];
}

const hasValue = (card: ReviewFieldCard | undefined) => Boolean(card && (card.fieldValue ?? '').trim());

/**
 * Visible table columns. ABBYY's default: if every column has a value, or every column is empty, all are shown; otherwise empty
 * columns are hidden, except a column that holds an error. "Always show all columns" shows them all; columns the operator turned
 * off in the column menu are hidden.
 */
export function visibleColumns(
  columns: ReviewSchemaNode[],
  rows: TableRow[],
  options: { alwaysShowAll: boolean; hidden: ReadonlySet<string>; hasError: (card: ReviewFieldCard) => boolean },
): ReviewSchemaNode[] {
  const shown = columns.filter((c) => !options.hidden.has(c.path));
  if (options.alwaysShowAll) return shown;
  const filled = (c: ReviewSchemaNode) => rows.some((r) => hasValue(r.cells[c.path]));
  const errored = (c: ReviewSchemaNode) => rows.some((r) => r.cells[c.path] && options.hasError(r.cells[c.path]));
  const withValues = columns.filter(filled).length;
  if (withValues === 0 || withValues === columns.length) return shown;
  return shown.filter((c) => filled(c) || errored(c));
}

/** True when anything inside the node needs the operator: used to collapse clean tables and to mark a group's name red. */
export function nodeHasError(node: FormNode, hasError: (card: ReviewFieldCard) => boolean): boolean {
  if (node.kind === 'field') return node.node.required ? !node.field || !hasValue(node.field) || hasError(node.field) : Boolean(node.field && hasError(node.field));
  if (node.kind === 'multiple') return node.items.some(hasError);
  if (node.kind === 'table') return node.rows.some((r) => Object.values(r.cells).some((c) => hasError(c) || (isRequiredColumn(node, c) && !hasValue(c))));
  return node.children.some((child) => nodeHasError(child, hasError));
}

function isRequiredColumn(node: Extract<FormNode, { kind: 'table' }>, card: ReviewFieldCard) {
  return Boolean(card.required) || node.columns.some((c) => c.path === card.schemaPath && c.required);
}

/** Paths of the tables and groups that contain the field, so selecting it (from the form, an error list or the image) opens them. */
export function containersOf(model: FormModel, fieldId: string): string[] {
  const found: string[] = [];
  const visit = (node: FormNode, trail: string[]): boolean => {
    if (node.kind === 'field') {
      if (node.field?.fieldId !== fieldId) return false;
      found.push(...trail);
      return true;
    }
    if (node.kind === 'multiple') {
      if (node.items.some((i) => i.fieldId === fieldId)) { found.push(...trail, node.node.path); return true; }
      return false;
    }
    if (node.kind === 'table') {
      if (node.rows.some((r) => Object.values(r.cells).some((c) => c.fieldId === fieldId))) { found.push(...trail, `${node.node.path}#table`); return true; }
      return false;
    }
    return node.children.some((child) => visit(child, [...trail, node.node.path]));
  };
  model.nodes.some((n) => visit(n, []));
  return found;
}
