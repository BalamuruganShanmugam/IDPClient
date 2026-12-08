import { useEffect, useRef, useState } from 'react';
import {
  DOCUMENT_FIELDS, childColumnNames, initialChildTables, isIdentifier, readChildTables, readColumnMap, readExcluded,
  setChildTable, setExcluded, setJsonMapEntry, type ChildTableSetting,
} from './destinationConfig';
import {
  addManage, addRenameColumn, addRenameTable, columnOf, describeChange, hasColumn, isReservedColumn, matchColumnsByName, tableState,
  tableWarnings, writtenColumns, type DatabaseInspection, type DatabaseSchemaChange, type DatabaseTableInfo, type TableState,
} from './databaseTables';
import type { ChildSource } from '../hooks/useSchemaOptions';

type Props = {
  fields: { name: string; label: string }[];
  /** This schema's mapping laid over the connection settings. */
  cfg: Record<string, string>;
  set: (key: string, value: string) => void;
  /** The schema's tables; each is exported to its own table. */
  childSources?: ChildSource[];
  /** The tables as they will be after the pending changes; null until checked. */
  inspection: DatabaseInspection | null;
  inspecting?: boolean;
  inspectError?: string | null;
  onInspect?: () => void;
  /** Structure changes confirmed here and applied when the destination is saved. */
  pending: DatabaseSchemaChange[];
  onPending: (next: DatabaseSchemaChange[]) => void;
  /** Reads a table as the database has it now: is a newly typed table name free? */
  checkTable?: (table: string) => Promise<DatabaseTableInfo>;
};

type Prompt =
  | { kind: 'column'; table: string; from: string; to: string; revert: () => void }
  | { kind: 'table'; from: string; to: string; revert: () => void };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const list = (names: string[]) => names.join(', ');
const verb = (names: string[], one: string, many: string) => (names.length === 1 ? one : many);

const STATE_TEXT: Record<TableState, { pill: string; label: string; text: string }> = {
  new: { pill: 'p-acc', label: 'New table', text: 'Created on the first export. Bold IDP manages it: columns for new fields are added for you, and exporting a document again replaces its earlier rows.' },
  managed: { pill: 'p-ok', label: 'Managed by Bold IDP', text: 'Bold IDP created this table or was allowed to manage it. Columns for new fields are added for you, renaming a column here renames it in the table, and exporting a document again replaces its earlier rows.' },
  existing: { pill: 'p-warn', label: 'Existing table', text: 'This table was not created by Bold IDP. Fields are written only to the columns you choose, and its columns are never added, renamed or removed. Exporting a document again adds new rows.' },
  unknown: { pill: 'p-n', label: 'Not checked', text: 'Enter the connection on step 1, then check the table to see whether it exists and what columns it has.' },
};

function StateBadge({ info, error }: { info: DatabaseTableInfo | null | undefined; error?: string | null }) {
  const state = tableState(info);
  const t = STATE_TEXT[state];
  return (
    <p className="note" role="status" style={{ margin: '6px 0 0' }}>
      <span className={`pill ${t.pill}`}>{t.label}</span> {error && state === 'unknown' ? error : t.text}
    </p>
  );
}

/**
 * The column of one field: a free name (with the table's columns suggested) for a table Bold IDP creates or manages, or a choice of
 * the table's own columns for someone else's table. `onCommit` runs when the user leaves the field, with the value it had on entry.
 */
function ColumnInput({ label, state, info, value, placeholder, disabled, onChange, onEnter, onCommit }: {
  label: string; state: TableState; info: DatabaseTableInfo | null | undefined; value: string; placeholder: string; disabled?: boolean;
  onChange: (v: string) => void; onEnter?: () => void; onCommit?: () => void;
}) {
  const listId = `cols-${label.replace(/[^A-Za-z0-9]/g, '-')}`;
  if (state === 'existing' && info) {
    const known = !value || hasColumn(info, value);
    return (
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Not mapped</option>
        {!known && <option value={value}>{value} (not in the table)</option>}
        {info.columns.map((c) => (
          <option key={c.name} value={c.name} disabled={c.generated}>
            {c.name} ({c.type}{c.isPrimaryKey ? ', PK' : ''}{c.required ? ', required' : ''}{c.generated ? ', filled by the database' : ''})
          </option>
        ))}
      </select>
    );
  }
  return (
    <>
      <input type="text" className="mono" aria-label={label} list={info?.exists ? listId : undefined} placeholder={placeholder} disabled={disabled} value={value}
        onFocus={onEnter} onBlur={onCommit} onChange={(e) => onChange(e.target.value.trim())} />
      {info?.exists ? <datalist id={listId}>{info.columns.map((c) => <option key={c.name} value={c.name} />)}</datalist> : null}
    </>
  );
}

/**
 * What happens to one field's value, so the Note column is never blank: where it goes, or why it goes nowhere.
 * `earlier` is the column the field wrote to before it was turned off.
 */
export function rowNote(state: TableState, info: DatabaseTableInfo | null | undefined, off: boolean, target: string | undefined, earlier: string | undefined, unit: 'documents' | 'rows'): string {
  if (off) {
    const kept = earlier ? columnOf(info, earlier) : undefined;
    if (!kept) return 'Not written.';
    return kept.required && state === 'existing'
      ? `${kept.name} must have a value: exports fail while this is off.`
      : `${kept.name} keeps its earlier values; new ${unit} leave it empty.`;
  }
  if (!target) return 'Not written. Choose a column to write it.';
  switch (state) {
    case 'new': return 'New column, created on the first export.';
    case 'managed': return hasColumn(info, target) ? 'Written to this column.' : 'New column, added on the next export.';
    case 'existing': return hasColumn(info, target) ? 'Written to this column.' : 'Not in the table.';
    default: return 'Written to this column.';
  }
}

function Warnings({ table, info, written, needsKey = false }: { table: string; info: DatabaseTableInfo | null | undefined; written: string[]; needsKey?: boolean }) {
  const w = tableWarnings(info, written);
  if (w.required.length + w.missing.length + w.generated.length === 0 && !needsKey) return null;
  return (
    <div className="card" role="alert" style={{ background: 'var(--warn-soft)', padding: 10, marginTop: 8 }}>
      {needsKey && <p className="note" style={{ margin: 0 }}>Choose the key column of {table}: it links each row to its document.</p>}
      {w.required.length > 0 && <p className="note" style={{ margin: 0 }}>Exports to {table} will fail: {list(w.required)} {verb(w.required, 'needs', 'need')} a value. Map a field to {verb(w.required, 'it', 'each')}.</p>}
      {w.missing.length > 0 && <p className="note" style={{ margin: 0 }}>{list(w.missing)} {verb(w.missing, 'is', 'are')} not in {table}. Choose another column, or let Bold IDP manage the table so it adds {verb(w.missing, 'it', 'them')}.</p>}
      {w.generated.length > 0 && <p className="note" style={{ margin: 0 }}>{list(w.generated)} {verb(w.generated, 'is', 'are')} filled by the database; choose another column.</p>}
    </div>
  );
}

export function DatabaseMapping({ fields: schemaFields, cfg, set, childSources = [], inspection, inspecting = false, inspectError = null, onInspect, pending, onPending, checkTable }: Props) {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const entered = useRef<Record<string, { column: string; raw: string; info: DatabaseTableInfo | null | undefined }>>({});

  const docFields = schemaFields.length > 0 ? schemaFields : DOCUMENT_FIELDS.map((f) => ({ name: f, label: f }));
  const fieldNames = docFields.map((f) => f.name);
  const table = (cfg.table ?? '').trim();
  const mainInfo = inspection?.main;
  const state = tableState(mainInfo);
  const chosen = readColumnMap(cfg);
  const excluded = readExcluded(cfg);
  const written = writtenColumns(fieldNames, chosen, excluded, state);
  // The column each field had before it was turned off, to say what happens to that column's data.
  const writtenIfIncluded = writtenColumns(fieldNames, chosen, [], state);
  const noneWritten = docFields.length > 0 && Object.keys(written).length === 0;
  const childTables = readChildTables(cfg);
  const missingChild = childSources.some((source) => !childTables[source.name]);
  // A key is needed only for someone else's child table (or one that already has a key column); Bold IDP's own tables link by IdpDocumentId.
  const keyShown = (source: string) => {
    const setting = childTables[source];
    if (!setting || !(setting.table ?? '').trim()) return false;
    return tableState(inspection?.children[source]) === 'existing' || (setting.keyColumn ?? '').trim() !== '';
  };
  const anyKey = childSources.some((source) => keyShown(source.name));
  const linkValid = fieldNames.some((f) => same(f, cfg.linkField || ''));
  const suggestedLink = fieldNames.find((f) => /(number|no|id|key)$/i.test(f)) ?? fieldNames[0];

  // Show-what-you-save: every source of the schema gets stored settings, so delivery writes what the screen shows.
  useEffect(() => {
    if (childSources.length > 0 && missingChild) set('childTables', JSON.stringify(initialChildTables(cfg, childSources)));
  }, [childSources, missingChild, cfg, set]);
  // A key value from another schema (invoiceNumber on a bank statement) becomes a field of this schema.
  useEffect(() => {
    if (anyKey && !linkValid && suggestedLink) set('linkField', suggestedLink);
  }, [anyKey, linkValid, suggestedLink, set]);

  /** Leaving a column of a managed table: a new name for a column that holds data asks whether to rename it in the table. */
  const columnCommit = (key: string, tableName: string, info: DatabaseTableInfo | null | undefined, next: string | undefined, revert: (raw: string) => void, stillUsed: (column: string) => boolean) => {
    const start = entered.current[key];
    delete entered.current[key];
    if (!start || tableState(info) !== 'managed' || !next) return;
    const from = start.column;
    if (!from || same(from, next) || !hasColumn(info, from) || hasColumn(info, next) || !isIdentifier(next) || isReservedColumn(next) || stillUsed(from)) return;
    setPrompt({ kind: 'column', table: tableName, from, to: next, revert: () => revert(start.raw) });
  };

  /** Leaving a table name: a new name for a managed table asks whether to rename the table (keeping its rows) or start a new one. */
  const tableCommit = async (key: string, next: string, revert: (raw: string) => void) => {
    const start = entered.current[key];
    delete entered.current[key];
    if (!start || !checkTable || tableState(start.info) !== 'managed' || !start.column || same(start.column, next) || !isIdentifier(next)) return;
    let target: DatabaseTableInfo;
    try { target = await checkTable(next); } catch { return; }
    if (target.exists) return;
    setPrompt({ kind: 'table', from: start.column, to: next, revert: () => revert(start.raw) });
  };

  const setChosen = (field: string, column: string) => set('columnMap', setJsonMapEntry(cfg, 'columnMap', field, column));

  return (
    <>
      <div className="grid c2">
        <div className="f"><label htmlFor="dw-table">Table Name *</label>
          <input id="dw-table" type="text" className="mono" value={cfg.table ?? ''}
            onFocus={() => { entered.current.table = { column: table, raw: cfg.table ?? '', info: mainInfo }; }}
            onBlur={(e) => { void tableCommit('table', e.target.value.trim(), (raw) => set('table', raw)); }}
            onChange={(e) => set('table', e.target.value)} />
          <span className="note">Type the name of an existing table, or a new name to have the table created.</span></div>
        <div className="f" style={{ alignSelf: 'end' }}>
          <div className="bar">
            {onInspect && <button type="button" className="btn sm" disabled={inspecting || !isIdentifier(table)} onClick={onInspect}>{inspecting ? 'Checking…' : 'Check table'}</button>}
            {state === 'existing' && <button type="button" className="btn sm" onClick={() => onPending(addManage(pending, table))}>Let Bold IDP manage this table</button>}
            {state === 'existing' && mainInfo && <button type="button" className="btn sm" onClick={() => set('columnMap', JSON.stringify(matchColumnsByName(fieldNames, mainInfo, chosen)))}>Match columns by name</button>}
          </div>
        </div>
      </div>
      <StateBadge info={mainInfo} error={inspectError} />
      {state === 'existing' && <p className="note" style={{ margin: '4px 0 0' }}>Letting Bold IDP manage the table allows it to add columns for new fields and rename columns you rename here. Its existing columns and rows are kept.</p>}

      <div className="bar" style={{ margin: '10px 0 6px' }}>
        <span className="sp1" />
        <button type="button" className="btn sm" onClick={() => set('excludedFields', '[]')}>Include all</button>
        <button type="button" className="btn sm" onClick={() => set('excludedFields', JSON.stringify(fieldNames))}>Exclude all</button>
      </div>
      {noneWritten ? <p className="note" role="alert">{state === 'existing' ? 'Map at least one field to a column.' : 'Include at least one field; the table needs a column.'}</p> : null}
      <div className="tw" style={{ maxHeight: 280, overflow: 'auto' }}>
        <table aria-label="Table columns">
          <thead><tr><th style={{ width: 60 }}>Include</th><th>Extracted Field</th><th>Column</th><th>Note</th></tr></thead>
          <tbody>{docFields.map((f) => {
            const off = excluded.includes(f.name);
            const key = `main:${f.name}`;
            const note = rowNote(state, mainInfo, off, written[f.name], writtenIfIncluded[f.name], 'documents');
            return (
              <tr key={f.name} style={off ? { opacity: 0.6 } : undefined}>
                <td style={{ textAlign: 'center' }}><input type="checkbox" aria-label={`Include ${f.name}`} checked={!off} onChange={(e) => set('excludedFields', setExcluded(cfg, f.name, !e.target.checked))} /></td>
                <td>{f.label}</td>
                <td>
                  <ColumnInput label={`Column for ${f.name}`} state={state} info={mainInfo} value={chosen[f.name] ?? ''} disabled={off}
                    placeholder={off ? 'Not written' : state === 'existing' ? 'Not mapped' : writtenColumns(fieldNames, chosen, excluded, state)[f.name] ?? f.name}
                    onChange={(v) => setChosen(f.name, v)}
                    onEnter={() => { entered.current[key] = { column: written[f.name] ?? '', raw: chosen[f.name] ?? '', info: mainInfo }; }}
                    onCommit={() => columnCommit(key, table, mainInfo, written[f.name], (raw) => setChosen(f.name, raw),
                      (column) => Object.entries(written).some(([other, c]) => other !== f.name && same(c, column)))} />
                </td>
                <td className="note">{note}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      {state === 'existing' && <Warnings table={table} info={mainInfo} written={Object.values(written)} />}

      {childSources.length > 0 && (
        <div className="card" style={{ marginTop: 12, background: 'var(--bg)' }}>
          <h3 style={{ fontSize: 13, margin: '0 0 4px' }}>Tables and Groups</h3>
          <p className="note" style={{ margin: 0 }}>Each one is saved to its own table, one row per table row. Tables Bold IDP manages link each row to its document by IdpDocumentId. Clear a table name to skip it.</p>
          {anyKey && (
            <div className="grid c2" style={{ marginTop: 10 }}>
              <div className="f"><label htmlFor="dw-child-link">Key Value (document field)</label>
                <select id="dw-child-link" value={linkValid ? cfg.linkField : suggestedLink ?? ''} onChange={(e) => set('linkField', e.target.value)}>
                  {docFields.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}
                </select>
                <span className="note">Written to the key column of each row, so the rows of someone else&apos;s table can be joined to their document.</span></div>
            </div>
          )}
          {childSources.map((source) => {
            const setting = childTables[source.name];
            if (!setting) return null;
            const childTable = (setting.table ?? '').trim();
            const skipped = !childTable;
            const info = inspection?.children[source.name];
            const childState = skipped ? 'unknown' : tableState(info);
            const update = (patch: Partial<ChildTableSetting>) => set('childTables', setChildTable(cfg, source.name, patch));
            const childExcluded = new Set((setting.excluded ?? []).map((e) => e.toLowerCase()));
            const listed: ChildTableSetting = { ...setting, columnMap: Object.fromEntries(source.columns.map((c) => [c.name, setting.columnMap?.[c.name] ?? ''])) };
            const childWritten = childColumnNames(listed, childState === 'existing');
            const keyColumn = (setting.keyColumn ?? '').trim();
            const tableKey = `table:${source.name}`;
            return (
              <fieldset key={source.name} aria-label={`Child table for ${source.name}`} style={{ marginTop: 12, border: '1px solid var(--line, #e5e7eb)', borderRadius: 6, padding: 10 }}>
                <legend className="mono" style={{ fontSize: 12 }}>{source.name} <span className="note">(table)</span></legend>
                <div className="grid c2">
                  <div className="f"><label htmlFor={`dw-ct-${source.name}`}>Table</label>
                    <input id={`dw-ct-${source.name}`} type="text" className="mono" placeholder="Not saved" value={setting.table}
                      onFocus={() => { entered.current[tableKey] = { column: childTable, raw: setting.table ?? '', info }; }}
                      onBlur={(e) => { void tableCommit(tableKey, e.target.value.trim(), (raw) => update({ table: raw })); }}
                      onChange={(e) => update({ table: e.target.value })} /></div>
                  {keyShown(source.name) && <div className="f"><label htmlFor={`dw-ck-${source.name}`}>{childState === 'existing' ? 'Key Column *' : 'Key Column (optional)'}</label>
                    {childState === 'existing' && info
                      ? (
                        <select id={`dw-ck-${source.name}`} value={setting.keyColumn} onChange={(e) => update({ keyColumn: e.target.value })}>
                          <option value="">Choose column…</option>
                          {keyColumn && !hasColumn(info, keyColumn) && <option value={keyColumn}>{keyColumn} (not in the table)</option>}
                          {info.columns.filter((c) => !c.generated).map((c) => <option key={c.name} value={c.name}>{c.name} ({c.type})</option>)}
                        </select>
                      )
                      : <input id={`dw-ck-${source.name}`} type="text" className="mono" disabled={skipped} value={setting.keyColumn} placeholder="Not needed" onChange={(e) => update({ keyColumn: e.target.value })} />}
                    {childState !== 'existing' && <span className="note">Not needed: rows are linked by IdpDocumentId. Clear it to stop writing this column.</span>}
                  </div>}
                </div>
                {!skipped && <StateBadge info={info} />}
                {!skipped && childState === 'existing' && (
                  <div className="bar" style={{ marginTop: 6 }}>
                    <button type="button" className="btn sm" onClick={() => onPending(addManage(pending, childTable))}>Let Bold IDP manage this table</button>
                  </div>
                )}
                {!skipped && (
                  <div className="tw" style={{ marginTop: 8 }}>
                    <table aria-label={`Columns of ${source.name}`}>
                      <thead><tr><th style={{ width: 60 }}>Include</th><th>Field</th><th>Column</th><th>Note</th></tr></thead>
                      <tbody>{source.columns.map((column) => {
                        const value = setting.columnMap?.[column.name] ?? '';
                        const setTarget = (v: string) => update({ columnMap: { ...listed.columnMap, [column.name]: v.trim() } });
                        const off = childExcluded.has(column.name.toLowerCase());
                        const target = childWritten[column.name];
                        const key = `${source.name}:${column.name}`;
                        const earlier = off ? childColumnNames({ ...listed, excluded: [] }, childState === 'existing')[column.name] : undefined;
                        const note = rowNote(childState, info, off, target, earlier, 'rows');
                        return (
                          <tr key={column.name} style={off ? { opacity: 0.6 } : undefined}>
                            <td style={{ textAlign: 'center' }}><input type="checkbox" aria-label={`Include ${source.name}.${column.name}`} checked={!off}
                              onChange={(e) => update({
                                columnMap: listed.columnMap,
                                excluded: e.target.checked ? (setting.excluded ?? []).filter((x) => x.toLowerCase() !== column.name.toLowerCase()) : [...(setting.excluded ?? []), column.name],
                              })} /></td>
                            <td>{column.label}</td>
                            <td>
                              <ColumnInput label={`Column for ${source.name}.${column.name}`} state={childState} info={info} value={value} disabled={off}
                                placeholder={off ? 'Not written' : childState === 'existing' ? 'Not mapped' : target ?? column.name}
                                onChange={setTarget}
                                onEnter={() => { entered.current[key] = { column: target ?? '', raw: value, info }; }}
                                onCommit={() => columnCommit(key, childTable, info, target,
                                  (raw) => setTarget(raw),
                                  (col) => same(keyColumn, col) || Object.entries(childWritten).some(([other, c]) => other !== column.name && same(c, col)))} />
                            </td>
                            <td className="note">{note}</td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  </div>
                )}
                {!skipped && childState === 'existing' && <Warnings table={childTable} info={info} written={[...Object.values(childWritten), ...(keyColumn ? [keyColumn] : [])]} needsKey={!keyColumn} />}
              </fieldset>
            );
          })}
        </div>
      )}

      {pending.length > 0 && (
        <div className="card" style={{ marginTop: 12, background: 'var(--bg)' }} aria-label="Changes applied on save">
          <h3 style={{ fontSize: 13, margin: '0 0 4px' }}>Changes applied when you save</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {pending.map((c) => (
              <li key={describeChange(c)} className="note">{describeChange(c)}{' '}
                <button type="button" className="btn sm" onClick={() => onPending(pending.filter((x) => x !== c))}>Undo</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {prompt && (
        <div className="card" role="alertdialog" aria-modal="false" aria-labelledby="dw-rename-title" style={{ marginTop: 12, borderColor: 'var(--accent)' }}>
          <h3 id="dw-rename-title" style={{ fontSize: 13, margin: '0 0 6px' }}>
            {prompt.kind === 'column' ? `Column ${prompt.from} already holds data` : `Table ${prompt.from} already holds data`}
          </h3>
          <p className="note" style={{ margin: '0 0 8px' }}>
            {prompt.kind === 'column'
              ? `Rename ${prompt.from} to ${prompt.to} in ${prompt.table} so earlier and new documents stay in one column, or write new documents to a new column ${prompt.to} and leave ${prompt.from} with the earlier values.`
              : `Rename ${prompt.from} to ${prompt.to} so its rows stay together, or create a new table ${prompt.to} and leave ${prompt.from} as it is.`}
          </p>
          <div className="bar">
            <button type="button" className="btn pri sm" onClick={() => {
              onPending(prompt.kind === 'column' ? addRenameColumn(pending, prompt.table, prompt.from, prompt.to) : addRenameTable(pending, prompt.from, prompt.to));
              setPrompt(null);
            }}>{prompt.kind === 'column' ? 'Rename the column (recommended)' : 'Rename the table (recommended)'}</button>
            <button type="button" className="btn sm" onClick={() => setPrompt(null)}>{prompt.kind === 'column' ? 'Use a new column' : 'Create a new table'}</button>
            <button type="button" className="btn sm" onClick={() => { prompt.revert(); setPrompt(null); }}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}
