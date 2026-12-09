import { readChildTables, readMappings, uniqueColumnName } from './destinationConfig';

/** A column as a delivery needs to know it (server: DatabaseColumnInfo). */
export interface DatabaseColumnInfo { name: string; type: string; isPrimaryKey: boolean; nullable: boolean; hasDefault: boolean; generated: boolean; required: boolean }
/** Whether a table exists and whether Bold IDP created (or was allowed to manage) it. */
export interface DatabaseTableInfo { table: string; exists: boolean; managed: boolean; columns: DatabaseColumnInfo[] }
/** One schema's main table and child tables (keyed by schema path). */
export interface DatabaseInspection { main: DatabaseTableInfo; children: Record<string, DatabaseTableInfo> }

/**
 * A structure change the user confirmed; the server applies it when the destination is saved. `off` is a change the user switched
 * off on the screen: it stays listed (so it can be switched on again) but has no effect and is not sent.
 */
export type DatabaseSchemaChange = (
  | { kind: 'manage'; table: string }
  | { kind: 'renameTable'; table: string; from: string; to: string }
  | { kind: 'renameColumn'; table: string; from: string; to: string }
) & { off?: boolean };

/** Switches a listed change on or off. */
export function switchChange(pending: DatabaseSchemaChange[], change: DatabaseSchemaChange, on: boolean): DatabaseSchemaChange[] {
  return pending.map((c) => {
    if (c !== change) return c;
    const { off: _off, ...rest } = c;
    return on ? rest as DatabaseSchemaChange : { ...rest, off: true } as DatabaseSchemaChange;
  });
}

/** The "manage" change of a table, whether on or off. */
export const manageChange = (pending: DatabaseSchemaChange[], table: string) => pending.find((c) => c.kind === 'manage' && c.table.trim().toLowerCase() === table.trim().toLowerCase());

/** The changes the server applies on save: those switched on, without the screen-only flag. */
export function changesToSave(pending: DatabaseSchemaChange[]): DatabaseSchemaChange[] {
  return pending.filter((c) => !c.off).map(({ off: _off, ...c }) => c as DatabaseSchemaChange);
}

/** Columns Bold IDP adds to the tables it manages: the document a row came from, and a child row's position. */
export const RESERVED_COLUMNS = ['IdpDocumentId', 'IdpRowNumber'];
export const isReservedColumn = (name: string) => RESERVED_COLUMNS.some((r) => r.toLowerCase() === name.trim().toLowerCase());

/**
 * new: not there yet, created on the first export. managed: Bold IDP created it or was allowed to manage it. existing: someone else's
 * table, written only in the chosen columns and never altered. unknown: not checked (no connection yet, or the check failed).
 */
export type TableState = 'unknown' | 'new' | 'managed' | 'existing';

export function tableState(info: DatabaseTableInfo | null | undefined): TableState {
  if (!info) return 'unknown';
  if (!info.exists) return 'new';
  return info.managed ? 'managed' : 'existing';
}

const same = (a: string | undefined, b: string | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
export const hasColumn = (info: DatabaseTableInfo | null | undefined, name: string) => !!info?.columns.some((c) => same(c.name, name));
export const columnOf = (info: DatabaseTableInfo | null | undefined, name: string) => info?.columns.find((c) => same(c.name, name));

/** The name a table had before the pending renames: what the database still calls it. */
export function originalTableName(pending: DatabaseSchemaChange[], name: string): string {
  const rename = pending.find((c) => !c.off && c.kind === 'renameTable' && same(c.to, name));
  return rename && rename.kind === 'renameTable' ? rename.from : name;
}

/** A table as it will be once the pending changes are applied: renamed, its columns renamed, managed. */
export function withPending(info: DatabaseTableInfo, shownName: string, pending: DatabaseSchemaChange[]): DatabaseTableInfo {
  let managed = info.managed;
  let columns = info.columns;
  for (const c of pending) {
    if (c.off || !same(c.table, shownName)) continue;
    if (c.kind === 'manage' && info.exists) managed = true;
    if (c.kind === 'renameColumn') columns = columns.map((col) => (same(col.name, c.from) ? { ...col, name: c.to } : col));
  }
  return { ...info, table: shownName, managed, columns };
}

/** Adds "let Bold IDP manage this table" once. */
export function addManage(pending: DatabaseSchemaChange[], table: string): DatabaseSchemaChange[] {
  const existing = manageChange(pending, table);
  return existing ? switchChange(pending, existing, true) : [...pending, { kind: 'manage', table }];
}

/** Adds a column rename. A rename of a column that is itself a pending rename is merged into it; renaming back removes it. */
export function addRenameColumn(pending: DatabaseSchemaChange[], table: string, from: string, to: string): DatabaseSchemaChange[] {
  const earlier = pending.find((c) => !c.off && c.kind === 'renameColumn' && same(c.table, table) && same(c.to, from));
  if (earlier && earlier.kind === 'renameColumn') {
    const rest = pending.filter((c) => c !== earlier);
    return same(earlier.from, to) ? rest : [...rest, { ...earlier, to }];
  }
  return [...pending, { kind: 'renameColumn', table, from, to }];
}

/** Adds a table rename and moves the table's other pending changes to its new name (they name the table after its rename). */
export function addRenameTable(pending: DatabaseSchemaChange[], from: string, to: string): DatabaseSchemaChange[] {
  const moved = pending.map((c) => (c.kind !== 'renameTable' && same(c.table, from) ? { ...c, table: to } : c));
  const earlier = moved.find((c) => c.kind === 'renameTable' && same(c.to, from));
  if (earlier && earlier.kind === 'renameTable') {
    const rest = moved.filter((c) => c !== earlier);
    return same(earlier.from, to) ? rest : [...rest, { ...earlier, to, table: earlier.from }];
  }
  return [...moved, { kind: 'renameTable', table: from, from, to }];
}

export function describeChange(c: DatabaseSchemaChange): string {
  if (c.kind === 'manage') return `Let Bold IDP manage table ${c.table}`;
  if (c.kind === 'renameTable') return `Rename table ${c.from} to ${c.to}`;
  return `Rename column ${c.from} to ${c.to} in ${c.table}`;
}

const parse = <T,>(raw: string | undefined, fallback: T): T => { try { return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };

/**
 * Older settings had two sections: "Create tables automatically" (mode "create", names in columnNames) and "Use existing tables"
 * (mode "existing", names in columnMap, no excluded fields). One section keeps names in columnMap and remembers a table mapped as
 * someone else's with expectExisting. An existing-tables mapping converts at once. A create-tables mapping keeps its mode until its
 * table has been checked (see resolveLegacyCreate), so the server keeps treating its table as its own in the meantime.
 */
export function normalizeDatabaseConfig(cfg: Record<string, string>): Record<string, string> {
  const next = { ...cfg };
  delete next.addMissingColumns;
  delete next.mode;
  delete next.columnNames;
  const mappings = readMappings(cfg);
  for (const [schema, entry] of Object.entries(mappings)) {
    const e = { ...entry };
    delete e.addMissingColumns;
    if (e.mode === 'existing') {
      e.expectExisting = 'true';
      e.excludedFields = '[]';
      const children = readChildTables(e);
      for (const key of Object.keys(children)) children[key] = { ...children[key], expectExisting: true, excluded: [] };
      if (Object.keys(children).length > 0) e.childTables = JSON.stringify(children);
      delete e.mode;
      delete e.columnNames;
    } else if (e.mode === 'create') {
      e.columnMap = e.columnNames || '{}';
    } else {
      delete e.mode;
      delete e.columnNames;
    }
    mappings[schema] = e;
  }
  if (cfg.schemaMappings !== undefined) next.schemaMappings = JSON.stringify(mappings);
  return next;
}

/**
 * After the table of an older create-tables mapping is checked: it becomes a one-section mapping. Its tables that exist without
 * the Bold IDP marker were created by that older setting, so they are handed to Bold IDP (applied on save).
 */
export function resolveLegacyCreate(entry: Record<string, string>, inspection: DatabaseInspection): { entry: Record<string, string>; manage: string[] } {
  const e = { ...entry };
  delete e.mode;
  delete e.columnNames;
  const manage: string[] = [];
  if (inspection.main.exists && !inspection.main.managed) manage.push(inspection.main.table);
  for (const info of Object.values(inspection.children)) if (info.exists && !info.managed) manage.push(info.table);
  return { entry: e, manage };
}

/** Before saving: a create-tables mapping that was never checked still keeps its names where the server reads them. */
export function prepareDatabaseConfigForSave(cfg: Record<string, string>): Record<string, string> {
  const mappings = readMappings(cfg);
  for (const [schema, entry] of Object.entries(mappings)) {
    if (entry.mode === 'create') mappings[schema] = { ...entry, columnNames: entry.columnMap || '{}' };
  }
  return cfg.schemaMappings === undefined ? cfg : { ...cfg, schemaMappings: JSON.stringify(mappings) };
}

/**
 * The column each field is written to. A chosen column wins. A field with no chosen column is written to its own name made safe
 * when Bold IDP creates or manages the table, and not at all to someone else's table. Excluded fields get nothing.
 */
export function writtenColumns(fields: string[], chosen: Record<string, string>, excluded: string[], state: TableState): Record<string, string> {
  const norm = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const skip = new Set(excluded.map(norm));
  const byField = new Map(Object.entries(chosen).filter(([, v]) => v?.trim()).map(([k, v]) => [norm(k), v.trim()]));
  // Fields without a chosen column are told apart from each other only: a chosen column that clashes with one is a conflict the user
  // must resolve (see columnConflicts), not a reason to rename the other field's column.
  const used = new Set<string>();
  const result: Record<string, string> = {};
  for (const f of fields) {
    if (skip.has(norm(f))) continue;
    const column = byField.get(norm(f));
    if (column) result[f] = column;
    else if (state !== 'existing') result[f] = uniqueColumnName(f, used);
  }
  return result;
}

export interface TableWarnings {
  /** Columns that must have a value but get none: every export fails. */
  required: string[];
  /** Chosen columns the table does not have (someone else's table: it is not changed). */
  missing: string[];
  /** Chosen columns the database fills itself. */
  generated: string[];
}

/** What would make exports to someone else's table fail. A table Bold IDP manages adds missing columns, so it has none of these. */
export function tableWarnings(info: DatabaseTableInfo | null | undefined, written: string[]): TableWarnings {
  const none = { required: [], missing: [], generated: [] };
  if (!info || !info.exists || info.managed) return none;
  const set = new Set(written.map((w) => w.toLowerCase()));
  return {
    required: info.columns.filter((c) => c.required && !set.has(c.name.toLowerCase())).map((c) => c.name),
    missing: written.filter((w) => !hasColumn(info, w)),
    generated: written.filter((w) => columnOf(info, w)?.generated),
  };
}

/** Fields whose names match a column of the table, ignoring case and punctuation: a starting point for someone else's table. */
export function matchColumnsByName(fields: string[], info: DatabaseTableInfo, chosen: Record<string, string>): Record<string, string> {
  const norm = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const taken = new Set(Object.values(chosen).filter(Boolean).map((v) => v.toLowerCase()));
  const next = { ...chosen };
  for (const f of fields) {
    if (next[f]?.trim()) continue;
    const column = info.columns.find((c) => !c.generated && norm(c.name) === norm(f) && !taken.has(c.name.toLowerCase()));
    if (column) { next[f] = column.name; taken.add(column.name.toLowerCase()); }
  }
  return next;
}

/** A table of the connection's database schema (server: DatabaseTableSummary). */
export interface DatabaseTableSummary { name: string; managed: boolean }

type ValueKind = 'text' | 'number' | 'integer' | 'date' | 'boolean';

/** The conversion a database column needs, by its type (same rule as the server's KindOf). */
export function columnKind(dbType: string): ValueKind | null {
  const t = dbType.trim().toLowerCase();
  if (['bit', 'boolean', 'bool'].includes(t)) return 'boolean';
  if (['int', 'integer', 'bigint', 'smallint', 'tinyint', 'int2', 'int4', 'int8'].includes(t)) return 'integer';
  if (/^(numeric|decimal|float)/.test(t) || ['money', 'smallmoney', 'real', 'double precision'].includes(t)) return 'number';
  if (t === 'date' || t === 'smalldatetime' || /^(datetime|timestamp)/.test(t)) return 'date';
  if (/char|text/.test(t)) return 'text';
  return null;
}

/** A schema field type as the kind of value it holds. */
export function fieldKind(type: string | undefined): ValueKind {
  switch ((type ?? '').toLowerCase()) {
    case 'number': case 'decimal': case 'currency': return 'number';
    case 'integer': return 'integer';
    case 'date': return 'date';
    case 'boolean': return 'boolean';
    default: return 'text';
  }
}

/**
 * What happens when a field's values meet a column of another type. Values are converted for the column: a value that cannot be
 * read for it is left empty and listed in the export result, instead of failing the export.
 */
export function typeNote(fieldType: string | undefined, column: DatabaseColumnInfo | undefined): string | null {
  if (!column) return null;
  const to = columnKind(column.type);
  const from = fieldKind(fieldType);
  if (!to || to === 'text' || to === from) return null;
  if (to === 'number' && from === 'integer') return null;
  if (to === 'integer' && from === 'number') return `${column.type} column: decimals are rounded to whole numbers.`;
  const what = { number: 'numbers', integer: 'whole numbers', date: 'dates', boolean: 'yes/no values' }[to];
  return `${column.type} column: values that are not ${what} are left empty.`;
}

/**
 * Fields that would share one column: two chosen the same, or one chosen the column another field writes under its own name (in a
 * table Bold IDP creates or manages). Saving is blocked until each field has a column of its own, so no column is renamed "_2" behind
 * the user's back. `taken` holds other columns of the table already in use (a child table's key column).
 */
export function columnConflicts(fields: string[], chosen: Record<string, string>, excluded: string[], state: TableState, taken: string[] = []): Record<string, string> {
  const norm = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const skip = new Set(excluded.map(norm));
  const byField = new Map(Object.entries(chosen).filter(([, v]) => v?.trim()).map(([k, v]) => [norm(k), v.trim()]));
  const owners = new Map<string, string[]>();
  for (const t of taken.filter(Boolean)) owners.set(t.toLowerCase(), ['the key column']);
  const defaults = new Set<string>();
  for (const f of fields) {
    if (skip.has(norm(f))) continue;
    const pick = byField.get(norm(f));
    // A field without a chosen column writes to its own name; two such fields with one name are told apart by the server (_2).
    const column = pick ?? (state === 'existing' ? undefined : uniqueColumnName(f, defaults));
    if (!column) continue;
    const key = column.toLowerCase();
    owners.set(key, [...(owners.get(key) ?? []), f]);
  }
  const problems: Record<string, string> = {};
  for (const [, names] of owners) {
    if (names.length < 2) continue;
    for (const f of names) {
      if (f === 'the key column' || !byField.has(norm(f))) continue;
      const others = names.filter((n) => n !== f);
      problems[f] = `${byField.get(norm(f))} is already the column of ${others.join(', ')}. Choose another column.`;
    }
  }
  return problems;
}

/**
 * A child table still named after the main table ("Invoice_Processing_LineItems") is renamed with it, so line items follow the main
 * table when its name changes. A child table the user named differently keeps its name.
 */
export function childTablesFollowingMain(childTablesJson: string | undefined, oldMain: string, newMain: string): string | null {
  let all: Record<string, { table?: string } & Record<string, unknown>>;
  try { all = JSON.parse(childTablesJson || '{}'); } catch { return null; }
  const safe = (v: string) => { const n = v.trim().replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'Documents'; return /^[0-9]/.test(n) ? `F_${n}` : n; };
  const named = (main: string, source: string) => `${main.trim() || 'Documents'}_${safe(source)}`.slice(0, 64);
  let changed = false;
  for (const [source, setting] of Object.entries(all)) {
    if (!setting?.table || setting.table !== named(oldMain, source)) continue;
    all[source] = { ...setting, table: named(newMain, source) };
    changed = true;
  }
  return changed ? JSON.stringify(all) : null;
}

/** Column choices that the table does not have (left from the table chosen before): they are cleared when someone else's table is picked. */
export function pruneMissingColumns(chosen: Record<string, string>, info: DatabaseTableInfo): Record<string, string> | null {
  const next = Object.fromEntries(Object.entries(chosen).filter(([, c]) => !c?.trim() || hasColumn(info, c)));
  return Object.keys(next).length === Object.keys(chosen).length ? null : next;
}
