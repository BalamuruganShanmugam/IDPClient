// Data form model for the review workspace (S005R FR-7D.1, IDP-1004): fields in schema order, table cells as flat cards labelled
// with their row, groups as sections. Only schema fields are shown (FR-7D.3).
import type { ReviewSchemaNode, ReviewValidationIssue } from '../types/review';
import type { ReviewFieldCard } from '../components/ExtractionReviewPanel';
import { toFieldReviewStatus } from '../fieldReview/fieldReview';

export type TableRow = { rowIndex: number; cells: Record<string, ReviewFieldCard> };

export type FormNode =
  | { kind: 'field'; node: ReviewSchemaNode; field: ReviewFieldCard | null }
  /** A table; shown as flat cards labelled with the row. */
  | { kind: 'table'; node: ReviewSchemaNode; columns: ReviewSchemaNode[]; rows: TableRow[]; tableTitle: string; rowNoun: 'Row' }
  | { kind: 'group'; node: ReviewSchemaNode; children: FormNode[] };

export type FormModel = { nodes: FormNode[]; unplaced: ReviewFieldCard[] };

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

/** A cell that carries something: an extracted value, a value it had before an edit, or an edit in progress. Empty placeholders do not. */
function hasContent(card: ReviewFieldCard | undefined): boolean {
  if (!card) return false;
  return Boolean((card.fieldValue ?? '').trim() || (card.originalValue ?? '').trim() || card.isDirty);
}

/**
 * The table columns the grid shows: a column nothing was extracted into, in any row, is left out unless it is required (a required
 * column stays so its missing values are flagged). Empty cells the server created for such a column (older reviews) do not count.
 * A table without rows shows every column, so a row can still be added.
 */
export function shownColumns(columns: ReviewSchemaNode[], rows: TableRow[]): ReviewSchemaNode[] {
  if (rows.length === 0) return columns;
  const shown = columns.filter((c) => c.required || rows.some((r) => hasContent(r.cells[c.path])));
  return shown.length > 0 ? shown : columns;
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
    if (node.kind === 'table') {
      const rows = rowsOf(node.children, placed);
      return { kind: 'table', node, columns: shownColumns(node.children, rows), rows, tableTitle: node.displayName || node.name, rowNoun: 'Row' };
    }
    if (node.kind === 'group') {
      const simple = node.children.filter((c) => c.kind === 'field');
      const nested = node.children.filter((c) => c.kind !== 'field').map(toNode);
      const children: FormNode[] = [...simple.map(toNode), ...nested];
      return { kind: 'group', node, children };
    }
    // A field extracted more than once keeps its first value here; the rest are listed with the other fields.
    const cards = placed.get(node.path) ?? [];
    unplaced.push(...cards.slice(1));
    return { kind: 'field', node, field: cards[0] ?? null };
  };
  const nodes = structure.map(toNode);
  return { nodes, unplaced };
}

/** "Line Items · Row 2 · Amount": where a table cell sits, since the review pane shows no grid. */
export function rowLabel(tableTitle: string, rowNoun: string, rowIndex: number, column: string): string {
  return `${tableTitle} · ${rowNoun} ${rowIndex} · ${column}`;
}

/** Whether the data form shows the node: a field that was not extracted only when required, a table always, and a section only when it shows something. */
export function isNodeShown(node: FormNode): boolean {
  if (node.kind === 'field') return Boolean(node.field) || node.node.required;
  // A table is always shown: with no rows the reviewer can still add one.
  if (node.kind === 'table') return true;
  return node.children.some(isNodeShown);
}

/**
 * The fields the review pane and the document highlights use: with a schema structure, only fields placed on it (FR-7D.3).
 * The server already sends only these; this keeps an older server's extra fields off the screen too.
 */
export function reviewableFields<T extends { schemaPath?: string | null }>(fields: T[], structure: ReviewSchemaNode[]): T[] {
  return structure.length > 0 ? fields.filter((f) => Boolean(f.schemaPath)) : fields;
}

/** Every shown field card in data-form order: the order an operator moves through the form. */
export function formOrder(model: FormModel): ReviewFieldCard[] {
  const out: ReviewFieldCard[] = [];
  const visit = (node: FormNode) => {
    if (node.kind === 'field') { if (node.field) out.push(node.field); }
    else if (node.kind === 'table') node.rows.forEach((row) => node.columns.forEach((c) => { if (row.cells[c.path]) out.push(row.cells[c.path]); }));
    else node.children.forEach(visit);
  };
  model.nodes.forEach(visit);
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
  return issues.filter((issue) => (issue.schemaPath && field.schemaPath
    // A rule error placed on the schema names its exact field and row (FR-7D.6).
    ? compact(issue.schemaPath) === compact(field.schemaPath) && (issue.rowIndex ?? null) === (field.rowIndex ?? null)
    : issueFieldNames(issue).some((name) => keys.has(compact(name)))
  ) || (Boolean(issue.relatedFields?.length) && issue.relatedFields!.some((name) => keys.has(compact(name)))));
}

/** The fields a rule concerns: the one it names and every other field it reads. */
export const issueFieldNames = (issue: ReviewValidationIssue): string[] => [issue.fieldName, ...(issue.relatedFields ?? [])];

/** True for a rule that did not run because an input was missing; it is neither an error nor a warning. */
export const isNotEvaluated = (issue: ReviewValidationIssue): boolean => issue.evaluation === 'notEvaluated';

/** Names (extracted name, schema path, leaf name) of every schema field, compacted for matching. */
export function schemaFieldKeys(structure: ReviewSchemaNode[]): Set<string> {
  const keys = new Set<string>();
  const visit = (nodes: ReviewSchemaNode[]) => nodes.forEach((n) => {
    if (n.kind === 'field') [n.name, n.displayName, n.path, n.path.split('.').pop() ?? ''].forEach((k) => keys.add(compact(k)));
    visit(n.children);
  });
  visit(structure);
  return keys;
}

/**
 * Whether a reviewer can see (or fill) any field the rule concerns. A rule about a field that is neither on the form nor in the
 * schema is a schema design problem: reviewers cannot fix it, so it is not shown to them.
 */
export function issueIsReviewable(issue: ReviewValidationIssue, ordered: ReviewFieldCard[], schemaKeys: Set<string>): boolean {
  return ordered.some((f) => issuesFor(f, [issue]).length > 0) || issueFieldNames(issue).some((n) => schemaKeys.has(compact(n)));
}

/** ABBYY "format error": a value the operator still has to check (low confidence, missing or not yet reviewed). */
export function hasFormatError(field: ReviewFieldCard): boolean {
  // Same rule as the panel's resolveFieldStatus: a local edit counts as corrected.
  if (field.isDirty) return false;
  return (field.reviewStatus ?? toFieldReviewStatus(field.validationStatusLabel)) === 'NeedsReview';
}

/** ABBYY order: every format error in form order first, then every rule error in form order. */
export function errorSequence(ordered: ReviewFieldCard[], issues: ReviewValidationIssue[], needsFix: (field: ReviewFieldCard) => boolean = () => false): ReviewFieldCard[] {
  const format = ordered.filter(hasFormatError);
  const rule = ordered.filter((f) => !hasFormatError(f) && issuesFor(f, issues).length > 0);
  // Fields the form also marks red (a failed Validate, a required value left empty) are part of the walk.
  const other = ordered.filter((f) => !hasFormatError(f) && issuesFor(f, issues).length === 0 && needsFix(f));
  return [...format, ...rule, ...other];
}

/** The next error after the selected field, wrapping to the first; null when nothing is left to fix. */
export function nextError(sequence: ReviewFieldCard[], selectedFieldId?: string | null): ReviewFieldCard | null {
  if (sequence.length === 0) return null;
  const at = sequence.findIndex((f) => f.fieldId === selectedFieldId);
  return sequence[(at + 1) % sequence.length];
}

const hasValue = (card: ReviewFieldCard | undefined) => Boolean(card && (card.fieldValue ?? '').trim());

/** True when anything inside the node needs the operator: used to mark a group's name red. */
export function nodeHasError(node: FormNode, hasError: (card: ReviewFieldCard) => boolean): boolean {
  if (node.kind === 'field') return node.node.required ? !node.field || !hasValue(node.field) || hasError(node.field) : Boolean(node.field && hasError(node.field));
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
    if (node.kind === 'table') {
      if (node.rows.some((r) => Object.values(r.cells).some((c) => c.fieldId === fieldId))) { found.push(...trail); return true; }
      return false;
    }
    return node.children.some((child) => visit(child, [...trail, node.node.path]));
  };
  model.nodes.some((n) => visit(n, []));
  return found;
}
