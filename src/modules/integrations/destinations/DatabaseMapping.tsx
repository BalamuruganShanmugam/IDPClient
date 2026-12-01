import { useEffect, useState } from 'react';
import { DOCUMENT_FIELDS, FIELD_FORMATS, LINE_ITEM_DEFAULT_MAP, LINE_ITEM_FIELDS, initialChildTables, isIdentifier, readChildTables, readColumnMap, suggestColumn, readJsonMap, setChildTable, setColumnField, setJsonMapEntry } from './destinationConfig';
import type { DiscoveredColumn } from './destinationsApi';
import type { ChildSource } from '../hooks/useSchemaOptions';

type Props = {
  fields: { name: string; label: string }[];
  cfg: Record<string, string>;
  set: (key: string, value: string) => void;
  columns: DiscoveredColumn[];
  busy: boolean;
  onDiscover: () => void;
  /** The schema's tables, groups and multiple-items fields; each is exported to its own table. */
  childSources?: ChildSource[];
};

const KIND_LABEL: Record<ChildSource['kind'], string> = { table: 'table', group: 'group', multiple: 'multiple items' };

const formatSelect = (label: string, value: string, disabled: boolean, onChange: (v: string) => void) => (
  <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
    {FIELD_FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
  </select>
);

export function DatabaseMapping({ fields: schemaFields, cfg, set, columns, busy, onDiscover, childSources = [] }: Props) {
  const [newColumn, setNewColumn] = useState('');
  const [extra, setExtra] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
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
  const lineMap = readJsonMap(cfg, 'lineItemsMap');
  const lineFormats = readJsonMap(cfg, 'lineItemsFormats');
  const childTables = readChildTables(cfg);
  const missingChild = childSources.some((source) => !childTables[source.name]);

  // Show-what-you-save: every source of the schema gets stored settings, so delivery writes what the screen shows.
  useEffect(() => {
    if (childSources.length > 0 && missingChild) set('childTables', JSON.stringify(initialChildTables(cfg, childSources)));
  }, [childSources, missingChild, cfg, set]);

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
          <p className="note">The table is created on first delivery. Change a column name if you need a different one.</p>
          <div className="tw" style={{ maxHeight: 240, overflow: 'auto' }}>
            <table aria-label="New table columns">
              <thead><tr><th>Extracted Field</th><th>Suggested Column</th><th>Column Name</th></tr></thead>
              <tbody>{docFields.map((f) => (
                <tr key={f.name}>
                  <td>{f.label}</td>
                  <td className="mono">{suggestColumn(f.name)}</td>
                  <td><input type="text" className="mono" aria-label={`Column name for ${f.name}`} placeholder={suggestColumn(f.name)} value={names[f.name] ?? ''} onChange={(e) => set('columnNames', setJsonMapEntry(cfg, 'columnNames', f.name, e.target.value.trim()))} /></td>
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
              return (
                <tr key={name}>
                  <td>
                    <select aria-label={`Field for ${name}`} value={field} onChange={(e) => set('columnMap', setColumnField(cfg, name, e.target.value))}>
                      <option value="">Not mapped</option>
                      {docFields.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}
                    </select>
                  </td>
                  <td>{formatSelect(`Format for ${name}`, formats[field] ?? '', !field, (v) => set('columnFormats', setJsonMapEntry(cfg, 'columnFormats', field, v)))}</td>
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

      {childSources.length > 0 ? (
        <div className="card" style={{ marginTop: 12, background: 'var(--bg)' }}>
          <h3 style={{ fontSize: 13, margin: '0 0 4px' }}>Tables, Groups and Repeating Fields</h3>
          <p className="note" style={{ margin: 0 }}>Each one is saved to its own table, one row per table row or value, linked to the document by a key column. Clear a table name to skip it.</p>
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
            return (
              <fieldset key={source.name} aria-label={`Child table for ${source.name}`} style={{ marginTop: 12, border: '1px solid var(--line, #e5e7eb)', borderRadius: 6, padding: 10 }}>
                <legend className="mono" style={{ fontSize: 12 }}>{source.name} <span className="note">({KIND_LABEL[source.kind]})</span></legend>
                <div className="grid c2">
                  <div className="f"><label htmlFor={`dw-ct-${source.name}`}>Table</label>
                    <input id={`dw-ct-${source.name}`} type="text" className="mono" placeholder="Not saved" value={setting.table} onChange={(e) => update({ table: e.target.value })} /></div>
                  <div className="f"><label htmlFor={`dw-ck-${source.name}`}>Key Column</label>
                    <input id={`dw-ck-${source.name}`} type="text" className="mono" disabled={skipped} value={setting.keyColumn} onChange={(e) => update({ keyColumn: e.target.value })} /></div>
                </div>
                {!skipped && (
                  <div className="tw" style={{ marginTop: 8 }}>
                    <table aria-label={`Columns of ${source.name}`}>
                      <thead><tr><th>Field</th>{existing ? <th>Format</th> : <th>Suggested Column</th>}<th>{existing ? 'Database Column' : 'Column Name'}</th></tr></thead>
                      <tbody>{source.columns.map((column) => {
                        const target = setting.columnMap?.[column.name] ?? '';
                        return (
                          <tr key={column.name}>
                            <td>{column.label}</td>
                            {existing
                              ? <td>{formatSelect(`Format for ${source.name}.${column.name}`, setting.formats?.[column.name] ?? '', !target, (v) => update({ formats: { ...setting.formats, [column.name]: v } }))}</td>
                              : <td className="mono">{suggestColumn(column.name)}</td>}
                            <td><input type="text" className="mono" aria-label={`Column for ${source.name}.${column.name}`} placeholder="Not saved" value={target} onChange={(e) => update({ columnMap: { ...setting.columnMap, [column.name]: e.target.value.trim() } })} /></td>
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
      ) : (
        <div className="card" style={{ marginTop: 12, background: 'var(--bg)' }}>
          <h3 style={{ fontSize: 13, margin: '0 0 4px' }}>Line Items Table</h3>
          <p className="note" style={{ margin: 0 }}>Line items are saved to their own table, one row per line item, linked to the document by a key. Clear the table name to skip them.</p>
          {(
            <>
              <div className="grid c2" style={{ marginTop: 10 }}>
                <div className="f"><label htmlFor="dw-li-table">Line Items Table *</label>
                  <input id="dw-li-table" type="text" className="mono" value={cfg.lineItemsTable} onChange={(e) => set('lineItemsTable', e.target.value)} /></div>
                <div className="f"><label htmlFor="dw-li-key">Key Column in Line Items Table *</label>
                  <input id="dw-li-key" type="text" className="mono" value={cfg.lineItemsKey ?? ''} onChange={(e) => set('lineItemsKey', e.target.value)} /></div>
                <div className="f"><label htmlFor="dw-li-link">Key Value (document field)</label>
                  <select id="dw-li-link" value={cfg.linkField || 'invoiceNumber'} onChange={(e) => set('linkField', e.target.value)}>
                    {docFields.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}
                  </select></div>
              </div>
              <div className="tw" style={{ marginTop: 8 }}>
                <table aria-label="Line item mapping">
                  <thead><tr><th>Line Item Field</th>{existing ? <th>Format</th> : <th>Suggested Column</th>}<th>{existing ? 'Database Column' : 'Column Name'}</th></tr></thead>
                  <tbody>{LINE_ITEM_FIELDS.map((f) => (
                    <tr key={f}>
                      <td className="mono">{f}</td>
                      {existing ? <td>{formatSelect(`Format for line item ${f}`, lineFormats[f] ?? '', !lineMap[f], (v) => set('lineItemsFormats', setJsonMapEntry(cfg, 'lineItemsFormats', f, v)))}</td> : <td className="mono">{LINE_ITEM_DEFAULT_MAP[f]}</td>}
                      <td><input type="text" className="mono" aria-label={`Column for line item ${f}`} placeholder="Not saved" value={lineMap[f] ?? ''} onChange={(e) => set('lineItemsMap', setJsonMapEntry(cfg, 'lineItemsMap', f, e.target.value.trim()))} /></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
