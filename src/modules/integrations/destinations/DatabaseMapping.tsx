import { useEffect, useState } from 'react';
import { DOCUMENT_FIELDS, FIELD_FORMATS, childColumnNames, effectiveColumnNames, initialChildTables, isIdentifier, readChildTables, readColumnMap, readJsonMap, setChildTable, setColumnField, setJsonMapEntry } from './destinationConfig';
import type { DiscoveredColumn } from './destinationsApi';
import type { ChildSource } from '../hooks/useSchemaOptions';

type Props = {
  fields: { name: string; label: string }[];
  cfg: Record<string, string>;
  set: (key: string, value: string) => void;
  columns: DiscoveredColumn[];
  busy: boolean;
  onDiscover: () => void;
  /** The schema's tables; each is exported to its own table. */
  childSources?: ChildSource[];
  /** Existing Tables mode: reads the columns of a child table. */
  onDiscoverTable?: (table: string) => Promise<DiscoveredColumn[]>;
};

const KIND_LABEL: Record<ChildSource['kind'], string> = { table: 'table' };

const formatSelect = (label: string, value: string, disabled: boolean, onChange: (v: string) => void) => (
  <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
    {FIELD_FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
  </select>
);

/** A non-ISO date format sent to a date column may be rejected by the database. */
const dateMismatch = (format: string, type?: string) => !!type && /date|time/i.test(type) && format.startsWith('date:') && format !== 'date:yyyy-MM-dd';
const DATE_NOTE = 'This column holds dates; the database may reject this format. Use Date yyyy-MM-dd or As is.';

/** A column picker over discovered columns; a mapped column the table does not have yet stays selectable, marked (new). */
function ColumnSelect({ id, label, value, columns, allowEmpty = true, emptyLabel = 'Not mapped', onChange }: { id?: string; label: string; value: string; columns: DiscoveredColumn[]; allowEmpty?: boolean; emptyLabel?: string; onChange: (v: string) => void }) {
  const known = columns.some((c) => c.name.toLowerCase() === value.toLowerCase());
  return (
    <select id={id} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {allowEmpty && <option value="">{emptyLabel}</option>}
      {value && !known && <option value={value}>{value} (new)</option>}
      {columns.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.type}{c.isPrimaryKey ? ', PK' : ''})</option>)}
    </select>
  );
}

export function DatabaseMapping({ fields: schemaFields, cfg, set, columns, busy, onDiscover, childSources = [], onDiscoverTable }: Props) {
  const [newColumn, setNewColumn] = useState('');
  const [extra, setExtra] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [childColumns, setChildColumns] = useState<Record<string, DiscoveredColumn[]>>({});
  const [childBusy, setChildBusy] = useState<string | null>(null);
  const [childNotes, setChildNotes] = useState<Record<string, string>>({});
  const existing = cfg.mode === 'existing';
  const map = readColumnMap(cfg);
  const formats = readJsonMap(cfg, 'columnFormats');
  const known = new Map<string, DiscoveredColumn | null>();
  columns.forEach((c) => known.set(c.name, c));
  [...Object.values(map), ...extra].forEach((name) => { if (!known.has(name)) known.set(name, null); });
  const rows = [...known.entries()];
  const fieldOf = (column: string) => Object.entries(map).find(([, col]) => col === column)?.[0] ?? '';

  const addColumn = () => {
    const name = newColumn.trim();
    if (!isIdentifier(name)) { setLocalError('Column names can use letters, numbers and underscores only.'); return; }
    if (known.has(name)) { setLocalError('That column is already in the list.'); return; }
    setLocalError(null);
    setExtra((prev) => [...prev, name]);
    setNewColumn('');
  };

  const docFields = schemaFields.length > 0 ? schemaFields : DOCUMENT_FIELDS.map((f) => ({ name: f, label: f }));
  const names = readJsonMap(cfg, 'columnNames');
  // What the server creates for each field: the typed name, or the field name made safe and unique.
  const effective = effectiveColumnNames(docFields.map((f) => f.name), names);
  const childTables = readChildTables(cfg);
  const missingChild = childSources.some((source) => !childTables[source.name]);

  // Show-what-you-save: every source of the schema gets stored settings, so delivery writes what the screen shows.
  useEffect(() => {
    if (childSources.length > 0 && missingChild) set('childTables', JSON.stringify(initialChildTables(cfg, childSources)));
  }, [childSources, missingChild, cfg, set]);

  const discoverChild = async (source: string, table: string) => {
    if (!onDiscoverTable) return;
    setChildBusy(source);
    try {
      const found = await onDiscoverTable(table);
      setChildColumns((prev) => ({ ...prev, [source]: found }));
      setChildNotes((prev) => ({ ...prev, [source]: found.length ? `Found ${found.length} column(s).` : 'No columns found. Check the table name.' }));
    } catch (e) {
      setChildNotes((prev) => ({ ...prev, [source]: e instanceof Error ? e.message : 'Could not read the table.' }));
    } finally {
      setChildBusy(null);
    }
  };

  return (
    <>
      {existing ? (
        <>
          <div className="bar" style={{ marginBottom: 8 }}>
            <span className="note">Map extracted fields to the columns of the existing table.</span>
            <span className="sp1" />
            <button type="button" className="btn sm" disabled={busy} onClick={onDiscover}>Auto Column Discovery</button>
          </div>
          <div className="bar" style={{ marginBottom: 8 }}>
            <input type="text" className="mono" aria-label="New column name" placeholder="Column name" value={newColumn} onChange={(e) => setNewColumn(e.target.value)} style={{ maxWidth: 220 }} />
            <button type="button" className="btn sm" onClick={addColumn}>+ Add Column</button>
          </div>
          {localError ? <p className="note" role="alert">{localError}</p> : null}
          {rows.length === 0 ? <p className="note">Click Auto Column Discovery to load the table's columns, or add columns by hand with + Add Column.</p> : null}
        </>
      ) : (
        <>
          <p className="note">The table is created on first delivery. Leave a column name blank to use the name shown, or type your own. A number or yyyy-MM-dd date format also sets the column type.</p>
          <div className="tw" style={{ maxHeight: 240, overflow: 'auto' }}>
            <table aria-label="New table columns">
              <thead><tr><th>Extracted Field</th><th>Column Name</th><th>Format</th></tr></thead>
              <tbody>{docFields.map((f) => (
                <tr key={f.name}>
                  <td>{f.label}</td>
                  <td><input type="text" className="mono" aria-label={`Column name for ${f.name}`} placeholder={effective[f.name]} value={names[f.name] ?? ''} onChange={(e) => set('columnNames', setJsonMapEntry(cfg, 'columnNames', f.name, e.target.value.trim()))} /></td>
                  <td>{formatSelect(`Format for ${f.name}`, formats[f.name] ?? '', false, (v) => set('columnFormats', setJsonMapEntry(cfg, 'columnFormats', f.name, v)))}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}

      {existing && rows.length > 0 && (
        <div className="tw" style={{ maxHeight: 280, overflow: 'auto' }}>
          <table aria-label="Column mapping">
            <thead><tr><th>Extracted Field</th><th>Format</th><th>Database Column</th><th>Data Type</th><th style={{ width: 50 }}>PK</th></tr></thead>
            <tbody>{rows.map(([name, info]) => {
              const field = fieldOf(name);
              const format = formats[field] ?? '';
              return (
                <tr key={name}>
                  <td>
                    <select aria-label={`Field for ${name}`} value={field} onChange={(e) => set('columnMap', setColumnField(cfg, name, e.target.value))}>
                      <option value="">Not mapped</option>
                      {docFields.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}
                    </select>
                  </td>
                  <td>
                    {formatSelect(`Format for ${name}`, format, !field, (v) => set('columnFormats', setJsonMapEntry(cfg, 'columnFormats', field, v)))}
                    {dateMismatch(format, info?.type) ? <div className="note" role="status">{DATE_NOTE}</div> : null}
                  </td>
                  <td className="mono">{name}{info ? '' : ' (new)'}</td>
                  <td className="mono">{info?.type ?? '-'}</td>
                  <td style={{ textAlign: 'center' }}>{info?.isPrimaryKey ? '✓' : ''}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      {existing && <label className="tog" style={{ marginTop: 12 }}>
        <input type="checkbox" checked={cfg.addMissingColumns === 'true'} onChange={(e) => set('addMissingColumns', e.target.checked ? 'true' : 'false')} />
        <span><b>Create missing columns automatically</b> — columns that are mapped but not in the table are added on delivery.</span>
      </label>}

      {childSources.length > 0 && (
        <div className="card" style={{ marginTop: 12, background: 'var(--bg)' }}>
          <h3 style={{ fontSize: 13, margin: '0 0 4px' }}>Tables and Groups</h3>
          <p className="note" style={{ margin: 0 }}>
            Each one is saved to its own table, one row per table row or value, linked to the document by a key column. Clear a table name to skip it.
            {existing ? ' Use Discover Columns to pick from the columns of each existing table.' : ''}
          </p>
          <div className="grid c2" style={{ marginTop: 10 }}>
            <div className="f"><label htmlFor="dw-child-link">Key Value (document field)</label>
              <select id="dw-child-link" value={cfg.linkField || 'invoiceNumber'} onChange={(e) => set('linkField', e.target.value)}>
                {docFields.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}
              </select></div>
          </div>
          {childSources.map((source) => {
            const setting = childTables[source.name];
            if (!setting) return null;
            const skipped = !setting.table?.trim();
            const update = (patch: Partial<typeof setting>) => set('childTables', setChildTable(cfg, source.name, patch));
            const discovered = existing ? childColumns[source.name] : undefined;
            const typeOf = (column: string) => discovered?.find((c) => c.name.toLowerCase() === column.toLowerCase())?.type;
            // Create Tables mode: the name each blank column gets, computed in the stored order as the server does.
            const defaults = existing ? {} : childColumnNames({ ...setting, columnMap: Object.fromEntries(source.columns.map((c) => [c.name, setting.columnMap?.[c.name] ?? ''])) }, true);
            return (
              <fieldset key={source.name} aria-label={`Child table for ${source.name}`} style={{ marginTop: 12, border: '1px solid var(--line, #e5e7eb)', borderRadius: 6, padding: 10 }}>
                <legend className="mono" style={{ fontSize: 12 }}>{source.name} <span className="note">({KIND_LABEL[source.kind]})</span></legend>
                <div className="grid c2">
                  <div className="f"><label htmlFor={`dw-ct-${source.name}`}>Table</label>
                    <input id={`dw-ct-${source.name}`} type="text" className="mono" placeholder="Not saved" value={setting.table} onChange={(e) => update({ table: e.target.value })} /></div>
                  <div className="f"><label htmlFor={`dw-ck-${source.name}`}>Key Column</label>
                    {discovered && discovered.length > 0 && !skipped
                      ? <ColumnSelect id={`dw-ck-${source.name}`} label="Key Column" value={setting.keyColumn} columns={discovered} emptyLabel="Choose column…" onChange={(v) => update({ keyColumn: v })} />
                      : <input id={`dw-ck-${source.name}`} type="text" className="mono" disabled={skipped} value={setting.keyColumn} onChange={(e) => update({ keyColumn: e.target.value })} />}
                  </div>
                </div>
                {existing && !skipped && onDiscoverTable && (
                  <div className="bar" style={{ marginTop: 8 }}>
                    <button type="button" className="btn sm" disabled={childBusy !== null || !isIdentifier(setting.table.trim())} onClick={() => { void discoverChild(source.name, setting.table.trim()); }}>Discover Columns</button>
                    {childNotes[source.name] ? <span className="note" role="status">{childNotes[source.name]}</span> : null}
                  </div>
                )}
                {!skipped && (
                  <div className="tw" style={{ marginTop: 8 }}>
                    <table aria-label={`Columns of ${source.name}`}>
                      <thead><tr><th>Field</th><th>{existing ? 'Database Column' : 'Column Name'}</th><th>Format</th></tr></thead>
                      <tbody>{source.columns.map((column) => {
                        const target = setting.columnMap?.[column.name] ?? '';
                        const format = setting.formats?.[column.name] ?? '';
                        const setTarget = (v: string) => update({ columnMap: { ...setting.columnMap, [column.name]: v.trim() } });
                        return (
                          <tr key={column.name}>
                            <td>{column.label}</td>
                            <td>
                              {discovered && discovered.length > 0
                                ? <ColumnSelect label={`Column for ${source.name}.${column.name}`} value={target} columns={discovered} onChange={setTarget} />
                                : <input type="text" className="mono" aria-label={`Column for ${source.name}.${column.name}`} placeholder={existing ? 'Not mapped' : defaults[column.name]} value={target} onChange={(e) => setTarget(e.target.value)} />}
                            </td>
                            <td>
                              {formatSelect(`Format for ${source.name}.${column.name}`, format, existing && !target, (v) => update({ formats: { ...setting.formats, [column.name]: v } }))}
                              {dateMismatch(format, typeOf(target)) ? <div className="note" role="status">{DATE_NOTE}</div> : null}
                            </td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  </div>
                )}
              </fieldset>
            );
          })}
        </div>
      )}
    </>
  );
}
