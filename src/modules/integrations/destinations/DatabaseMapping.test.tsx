import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DatabaseMapping } from './DatabaseMapping';
import { defaultsFor, effectiveColumnNames, mappingView, readMappings, setMappingKey, uniqueColumnName, validate, validateColumnNames } from './destinationConfig';
import {
  addManage, addRenameColumn, addRenameTable, changesToSave, matchColumnsByName, switchChange, normalizeDatabaseConfig, originalTableName, prepareDatabaseConfigForSave,
  resolveLegacyCreate, tableState, tableWarnings, withPending, writtenColumns,
  childTablesFollowingMain, columnConflicts, columnKind, pruneMissingColumns, typeNote,
  type DatabaseColumnInfo, type DatabaseInspection, type DatabaseSchemaChange, type DatabaseTableInfo, type DatabaseTableSummary,
} from './databaseTables';

const col = (name: string, extra: Partial<DatabaseColumnInfo> = {}): DatabaseColumnInfo =>
  ({ name, type: 'nvarchar', isPrimaryKey: false, nullable: true, hasDefault: false, generated: false, required: false, ...extra });
const table = (name: string, managed: boolean, columns: DatabaseColumnInfo[], exists = true): DatabaseTableInfo => ({ table: name, exists, managed, columns });
const inspect = (main: DatabaseTableInfo): DatabaseInspection => ({ main, children: {} });

function Harness({ inspection = null, initial = {}, tables = [] }: { inspection?: DatabaseInspection | null; initial?: Record<string, string>; tables?: DatabaseTableSummary[] }) {
  // (rerender with another `inspection` to simulate the check of a newly chosen table)
  const [cfg, setCfg] = useState<Record<string, string>>({ ...defaultsFor('Database'), table: 'Invoices', ...initial });
  const [pending, setPending] = useState<DatabaseSchemaChange[]>([]);
  return (
    <>
      <DatabaseMapping fields={[]} cfg={cfg} set={(k, v) => setCfg((p) => ({ ...p, [k]: v }))} inspection={inspection} pending={pending} onPending={setPending} tables={tables} onInspect={() => undefined} />
      <output data-testid="cfg">{JSON.stringify(cfg)}</output>
      <output data-testid="pending">{JSON.stringify(pending)}</output>
    </>
  );
}
const cfgOf = () => JSON.parse(screen.getByTestId('cfg').textContent ?? '{}') as Record<string, string>;
const pendingOf = () => JSON.parse(screen.getByTestId('pending').textContent ?? '[]') as DatabaseSchemaChange[];
const chosenOf = () => JSON.parse(cfgOf().columnMap || '{}') as Record<string, string>;

const MANAGED = inspect(table('Invoices', true, [col('invoiceNumber'), col('vendorName'), col('totalAmount'), col('IdpDocumentId')]));
const ERP = inspect(table('Invoices', false, [
  col('id', { generated: true, isPrimaryKey: true }), col('inv_no', { required: true, nullable: false }), col('supplier'),
  col('company_code', { required: true, nullable: false }), col('created_at', { nullable: false, hasDefault: true }),
]));

describe('DatabaseMapping: one section for every table', () => {
  it('a new table: shows the default names, and a typed name is the chosen column', async () => {
    render(<Harness inspection={inspect(table('Invoices', false, [], false))} />);
    expect(screen.getByText('New table')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Include', 'Extracted Field', 'Column', 'Note']);
    const input = screen.getByLabelText('Column for invoiceNumber') as HTMLInputElement;
    expect(input.placeholder).toBe('invoiceNumber');
    await userEvent.type(input, 'INV_NO');
    expect(chosenOf().invoiceNumber).toBe('INV_NO');
  });

  it('not checked yet: behaves like a new table and says how to check it', () => {
    render(<Harness />);
    expect(screen.getByText('Not checked')).toBeInTheDocument();
    expect((screen.getByLabelText('Column for vendorName') as HTMLInputElement).placeholder).toBe('vendorName');
  });

  it('leaves out an unticked field and needs at least one field', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByLabelText('Include invoiceNumber'));
    expect(JSON.parse(cfgOf().excludedFields)).toEqual(['invoiceNumber']);
    expect(screen.getByLabelText('Column for invoiceNumber')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Exclude all' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Include at least one field');
    await userEvent.click(screen.getByRole('button', { name: 'Include all' }));
    expect(JSON.parse(cfgOf().excludedFields)).toEqual([]);
  });

  it('a managed table: a new name for a column that holds data asks to rename it in the table', async () => {
    render(<Harness inspection={MANAGED} />);
    expect(screen.getByText('Managed by Bold IDP')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Column for vendorName'), 'Supplier');
    await userEvent.tab();
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Column vendorName already holds data');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rename the column (recommended)' }));
    expect(pendingOf()).toEqual([{ kind: 'renameColumn', table: 'Invoices', from: 'vendorName', to: 'Supplier' }]);
    expect(screen.getByLabelText('Changes applied on save')).toHaveTextContent('Rename column vendorName to Supplier in Invoices');
    // A switch, not Undo: switched off it stays listed (so it can be switched on again) and is not sent on save.
    const sw = screen.getByRole('switch', { name: 'Rename column vendorName to Supplier in Invoices' });
    expect(sw).toBeChecked();
    await userEvent.click(sw);
    expect(sw).not.toBeChecked();
    expect(pendingOf()).toEqual([{ kind: 'renameColumn', table: 'Invoices', from: 'vendorName', to: 'Supplier', off: true }]);
    expect(changesToSave(pendingOf())).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    await userEvent.click(sw);
    expect(changesToSave(pendingOf())).toEqual([{ kind: 'renameColumn', table: 'Invoices', from: 'vendorName', to: 'Supplier' }]);
  });

  it('a managed table: the user may write to a new column instead, or cancel the change', async () => {
    render(<Harness inspection={MANAGED} />);
    await userEvent.type(screen.getByLabelText('Column for vendorName'), 'Supplier');
    await userEvent.tab();
    await userEvent.click(screen.getByRole('button', { name: 'Use a new column' }));
    expect(chosenOf().vendorName).toBe('Supplier');
    expect(pendingOf()).toEqual([]);
    expect(screen.getByLabelText('Column for vendorName').closest('tr')).toHaveTextContent('New column, added on the next export.');

    await userEvent.clear(screen.getByLabelText('Column for totalAmount'));
    await userEvent.type(screen.getByLabelText('Column for totalAmount'), 'Grand');
    await userEvent.tab();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(chosenOf().totalAmount).toBeUndefined();
  });

  it('a managed table: choosing another existing column asks nothing', async () => {
    render(<Harness inspection={MANAGED} />);
    await userEvent.type(screen.getByLabelText('Column for vendorName'), 'totalAmount');
    await userEvent.tab();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('turning off a field whose column holds data keeps the column and its values', async () => {
    render(<Harness inspection={MANAGED} />);
    await userEvent.click(screen.getByLabelText('Include vendorName'));
    expect(screen.getByText('vendorName keeps its earlier values; new documents leave it empty.')).toBeInTheDocument();
  });

  it("someone else's table: only its columns can be chosen, and what would make exports fail is shown", async () => {
    render(<Harness inspection={ERP} initial={{ expectExisting: 'true' }} />);
    expect(screen.getByText('Existing table')).toBeInTheDocument();
    const select = screen.getByLabelText('Column for invoiceNumber');
    expect(within(select).getByRole('option', { name: /id \(nvarchar, PK, filled by the database\)/ })).toBeDisabled();
    expect(screen.getAllByText('Not written. Choose a column to write it.')).toHaveLength(7);
    const alerts = () => screen.getAllByRole('alert').map((a) => a.textContent).join(' ');
    expect(alerts()).toContain('Map at least one field to a column.');
    expect(alerts()).toContain('inv_no, company_code need a value');

    await userEvent.selectOptions(select, 'inv_no');
    await userEvent.selectOptions(screen.getByLabelText('Column for vendorName'), 'company_code');
    expect(chosenOf()).toEqual({ invoiceNumber: 'inv_no', vendorName: 'company_code' });
    expect(screen.queryByRole('alert')).toBeNull();

    // Turning off a field written to a required column fails every export.
    await userEvent.click(screen.getByLabelText('Include vendorName'));
    expect(screen.getByText('company_code must have a value: exports fail while this is off.')).toBeInTheDocument();
    expect(alerts()).toContain('company_code needs a value');
  });

  it("someone else's table: can be handed to Bold IDP on save, and columns can be matched by name", async () => {
    const info = inspect(table('Invoices', false, [col('InvoiceNumber'), col('vendor_name'), col('Total')]));
    render(<Harness inspection={info} />);
    await userEvent.click(screen.getByRole('button', { name: 'Match columns by name' }));
    expect(chosenOf()).toEqual({ invoiceNumber: 'InvoiceNumber', vendorName: 'vendor_name' });
    const sw = screen.getByRole('switch', { name: /Let Bold IDP manage this table/ });
    expect(sw).not.toBeChecked();
    await userEvent.click(sw);
    expect(sw).toBeChecked();
    expect(pendingOf()).toEqual([{ kind: 'manage', table: 'Invoices' }]);
    // Switched off again: the switch stays where it is, and nothing is sent on save.
    await userEvent.click(screen.getByRole('switch', { name: /Let Bold IDP manage this table/ }));
    expect(screen.getByRole('switch', { name: /Let Bold IDP manage this table/ })).not.toBeChecked();
    expect(changesToSave(pendingOf())).toEqual([]);
    expect(screen.queryByLabelText('Changes applied on save')).toBeNull();
  });

  it('shows no manage switch for a table Bold IDP already manages or will create', () => {
    const { unmount } = render(<Harness inspection={MANAGED} />);
    expect(screen.queryByRole('switch')).toBeNull();
    unmount();
    render(<Harness inspection={inspect(table('Invoices', false, [], false))} />);
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('offers the tables of the database by name and never renames a table when the name changes', async () => {
    render(<Harness inspection={MANAGED} tables={[{ name: 'Invoices', managed: true }, { name: 'erp_invoices', managed: false }]} />);
    const input = screen.getByLabelText('Table Name *');
    const options = Array.from(document.querySelectorAll(`#${input.getAttribute('list')} option`)).map((o) => [o.getAttribute('value'), o.getAttribute('label')]);
    expect(options).toEqual([['Invoices', 'Invoices (managed by Bold IDP)'], ['erp_invoices', 'erp_invoices']]);
    await userEvent.clear(input);
    await userEvent.type(input, 'Bills');
    await userEvent.tab();
    expect(cfgOf().table).toBe('Bills');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(pendingOf()).toEqual([]);
  });

  it('shows only the state of the table, without the long explanation', () => {
    render(<Harness inspection={MANAGED} />);
    expect(screen.getByText('Managed by Bold IDP').closest('p')).toHaveTextContent(/^Managed by Bold IDP$/);
    expect(screen.queryByText(/Columns for new fields are added for you/)).toBeNull();
  });

  it("a Bold IDP table suggests only columns no other field writes, and a field cannot take another field's column", async () => {
    const info = inspect(table('Invoices', true, [col('invoiceNumber'), col('vendorName'), col('discountAmount'), col('OldVendor'), col('IdpDocumentId')]));
    render(<Harness inspection={info} />);
    const input = screen.getByLabelText('Column for invoiceNumber');
    expect(Array.from(document.querySelectorAll(`#${input.getAttribute('list')} option`)).map((o) => o.getAttribute('value'))).toEqual(['invoiceNumber', 'discountAmount', 'OldVendor']);
    await userEvent.type(screen.getByLabelText('Column for invoiceNumber'), 'vendorName');
    await userEvent.tab();
    const row = screen.getByLabelText('Column for invoiceNumber').closest('tr')!;
    expect(within(row).getByRole('alert')).toHaveTextContent('vendorName is already the column of vendorName. Choose another column.');
  });

  it('says what happens when a column has another type than its field', async () => {
    const erp = inspect(table('Invoices', false, [col('inv_no'), col('amount', { type: 'numeric(18,2)' }), col('qty', { type: 'int' })]));
    render(<Harness inspection={erp} />);
    await userEvent.selectOptions(screen.getByLabelText('Column for vendorName'), 'amount');
    expect(screen.getByLabelText('Column for vendorName').closest('tr')).toHaveTextContent('numeric(18,2) column: values that are not numbers are left empty.');
    expect(screen.queryByText(/listed in the export result/)).toBeNull();
  });
});

describe('the Note column', () => {
  const notes = () => screen.getAllByRole('row').slice(1).map((r) => r.lastElementChild?.textContent ?? '');

  it('says what happens to every field, whatever the table', async () => {
    const { unmount } = render(<Harness inspection={inspect(table('Invoices', false, [], false))} />);
    expect(notes().every((n) => n === 'New column, created on the first export.')).toBe(true);
    unmount();
    render(<Harness inspection={MANAGED} />);
    expect(screen.getByLabelText('Column for vendorName').closest('tr')).toHaveTextContent('Written to this column.');
    expect(screen.getByLabelText('Column for currency').closest('tr')).toHaveTextContent('New column, added on the next export.');
    await userEvent.click(screen.getByLabelText('Include currency'));
    expect(screen.getByLabelText('Column for currency').closest('tr')).toHaveTextContent('Not written.');
    expect(notes().every((n) => n.length > 0)).toBe(true);
  });

  it('has no hint about blank columns above the fields', () => {
    render(<Harness />);
    expect(screen.queryByText(/Leave a column blank/)).toBeNull();
  });
});

describe('switching tables', () => {
  it("clears column choices the newly chosen existing table does not have, but not when the destination is opened", async () => {
    const first = inspect(table('Invoices', false, [col('inv_no'), col('supplier')]));
    const initial = { columnMap: '{"invoiceNumber":"inv_no","vendorName":"supplier","currency":"gone"}' };
    const { rerender } = render(<Harness inspection={first} initial={initial} />);
    // Opened: a saved choice the table lacks stays (and is shown as not in the table).
    expect(chosenOf().currency).toBe('gone');

    await userEvent.clear(screen.getByLabelText('Table Name *'));
    await userEvent.type(screen.getByLabelText('Table Name *'), 'Erp2');
    rerender(<Harness inspection={inspect(table('Erp2', false, [col('supplier')]))} initial={initial} />);
    expect(chosenOf()).toEqual({ vendorName: 'supplier' });
    expect(screen.queryByText(/not in the table/)).toBeNull();
  });

  it('the table and column boxes offer only the database, not the browser\'s earlier entries', () => {
    render(<Harness inspection={MANAGED} tables={[{ name: 'Invoices', managed: true }]} />);
    expect(screen.getByLabelText('Table Name *')).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByLabelText('Column for invoiceNumber')).toHaveAttribute('autocomplete', 'off');
  });

  it('helpers: line-item tables named after the main table follow it; stale picks are found', () => {
    const children = JSON.stringify({ LineItems: { table: 'Invoice_Processing_LineItems' }, 'Accounts.Tx': { table: 'Invoice_Processing_Accounts_Tx' }, Notes: { table: 'MyNotes' } });
    expect(JSON.parse(childTablesFollowingMain(children, 'Invoice_Processing', 'Invoice_Processing1')!)).toEqual({
      LineItems: { table: 'Invoice_Processing1_LineItems' }, 'Accounts.Tx': { table: 'Invoice_Processing1_Accounts_Tx' }, Notes: { table: 'MyNotes' },
    });
    expect(childTablesFollowingMain(JSON.stringify({ Notes: { table: 'MyNotes' } }), 'A', 'B')).toBeNull();
    expect(pruneMissingColumns({ a: 'x', b: 'Y', c: '' }, table('T', false, [col('y')]))).toEqual({ b: 'Y', c: '' });
    expect(pruneMissingColumns({ b: 'y' }, table('T', false, [col('y')]))).toBeNull();
  });
});

describe('column types and conflicts', () => {
  it('reads column types as the server does', () => {
    expect(['int', 'numeric(18,4)', 'decimal', 'datetime2', 'timestamp without time zone', 'bit', 'nvarchar', 'uuid'].map(columnKind))
      .toEqual(['integer', 'number', 'number', 'date', 'date', 'boolean', 'text', null]);
  });

  it('explains each type mismatch', () => {
    expect(typeNote('decimal', col('q', { type: 'int' }))).toBe('int column: decimals are rounded to whole numbers.');
    expect(typeNote('string', col('d', { type: 'date' }))).toMatch(/not dates are left empty/);
    expect(typeNote('integer', col('n', { type: 'numeric' }))).toBeNull();
    expect(typeNote('number', col('t', { type: 'nvarchar' }))).toBeNull();
  });

  it('finds fields that would share a column', () => {
    expect(columnConflicts(['a', 'discountAmount'], { a: 'discountAmount' }, [], 'managed')).toEqual({ a: 'discountAmount is already the column of discountAmount. Choose another column.' });
    expect(columnConflicts(['a', 'discountAmount'], { a: 'discountAmount' }, ['discountAmount'], 'managed')).toEqual({});
    // Someone else's table: a field without a chosen column writes nothing, so it takes no column.
    expect(columnConflicts(['a', 'discountAmount'], { a: 'discountAmount' }, [], 'existing')).toEqual({});
    expect(columnConflicts(['x'], { x: 'Key' }, [], 'managed', ['Key'])).toEqual({ x: 'Key is already the column of the key column. Choose another column.' });
  });
});

describe('column names', () => {
  it('uses the server rule for default names, and a chosen name is kept as typed', () => {
    const used = new Set<string>();
    expect(uniqueColumnName('Invoice Number', used)).toBe('Invoice_Number');
    expect(uniqueColumnName('Amount (2)', used)).toBe('Amount_2');
    expect(uniqueColumnName('Invoice-Number', used)).toBe('Invoice_Number_2');
    expect(uniqueColumnName('1st', used)).toBe('F_1st');
    expect(effectiveColumnNames(['invoiceNumber', 'vendorName'], { vendorName: 'invoiceNumber' })).toEqual({ invoiceNumber: 'invoiceNumber_2', vendorName: 'invoiceNumber' });
    expect(effectiveColumnNames(['invoiceNumber', 'vendor name'], {}, ['invoiceNumber'])).toEqual({ 'vendor name': 'vendor_name' });
  });

  it("writes unchosen fields to their own names only in tables Bold IDP creates or manages", () => {
    expect(writtenColumns(['a', 'b'], { a: 'A' }, [], 'managed')).toEqual({ a: 'A', b: 'b' });
    expect(writtenColumns(['a', 'b'], { a: 'A' }, [], 'existing')).toEqual({ a: 'A' });
    expect(writtenColumns(['a', 'b'], { a: 'A' }, ['a'], 'new')).toEqual({ b: 'b' });
  });

  it('rejects unsafe, repeated or reserved column names among included fields', () => {
    const base = defaultsFor('Database');
    expect(validateColumnNames({ ...base, columnMap: '{"a":"x y"}' })).toMatch(/letters/);
    expect(validateColumnNames({ ...base, columnMap: '{"a":"X","b":"x"}' })).toMatch(/column of its own/);
    expect(validateColumnNames({ ...base, columnMap: '{"a":"X","b":"x"}', excludedFields: '["b"]' })).toBeNull();
    expect(validateColumnNames({ ...base, columnMap: '{"a":"idpdocumentid"}' })).toMatch(/keeps for itself/);
  });
});

describe('table state and pending changes', () => {
  it('names the state of a table', () => {
    expect(tableState(null)).toBe('unknown');
    expect(tableState(table('T', false, [], false))).toBe('new');
    expect(tableState(table('T', true, []))).toBe('managed');
    expect(tableState(table('T', false, []))).toBe('existing');
  });

  it('switching a change off keeps it listed but out of effect and out of the save', () => {
    const p = addRenameColumn(addManage([], 'T'), 'T', 'a', 'b');
    const off = switchChange(p, p[0], false);
    expect(off[0]).toEqual({ kind: 'manage', table: 'T', off: true });
    expect(withPending(table('T', false, [col('a')]), 'T', off).managed).toBe(false);
    expect(changesToSave(off)).toEqual([{ kind: 'renameColumn', table: 'T', from: 'a', to: 'b' }]);
    expect(addManage(off, 'T')[0]).toEqual({ kind: 'manage', table: 'T' });
  });

  it('merges chained renames and drops a rename back to the start', () => {
    let p = addRenameColumn([], 'T', 'a', 'b');
    p = addRenameColumn(p, 'T', 'b', 'c');
    expect(p).toEqual([{ kind: 'renameColumn', table: 'T', from: 'a', to: 'c' }]);
    expect(addRenameColumn(p, 'T', 'c', 'a')).toEqual([]);
    expect(addManage(addManage([], 'T'), 't')).toHaveLength(1);
  });

  it('moves a renamed table\'s other changes to its new name and remembers the name the database has', () => {
    let p: DatabaseSchemaChange[] = addRenameColumn(addManage([], 'T'), 'T', 'a', 'b');
    p = addRenameTable(p, 'T', 'U');
    expect(p).toEqual([{ kind: 'manage', table: 'U' }, { kind: 'renameColumn', table: 'U', from: 'a', to: 'b' }, { kind: 'renameTable', table: 'T', from: 'T', to: 'U' }]);
    expect(addRenameTable(p, 'U', 'V').at(-1)).toEqual({ kind: 'renameTable', table: 'T', from: 'T', to: 'V' });
    expect(originalTableName(p, 'U')).toBe('T');
    const shown = withPending(table('T', false, [col('a')]), 'U', p);
    expect([shown.table, shown.managed, shown.columns.map((c) => c.name)]).toEqual(['U', true, ['b']]);
  });

  it("lists what would make exports to someone else's table fail", () => {
    expect(tableWarnings(ERP.main, ['inv_no', 'nope', 'id'])).toEqual({ required: ['company_code'], missing: ['nope'], generated: ['id'] });
    expect(tableWarnings(MANAGED.main, ['nope'])).toEqual({ required: [], missing: [], generated: [] });
    expect(matchColumnsByName(['Supplier', 'id'], ERP.main, {})).toEqual({ Supplier: 'supplier' });
  });
});

describe('older two-section settings', () => {
  const old = (entry: Record<string, string>) => ({ ...defaultsFor('Database'), mode: 'create', addMissingColumns: 'true', columnNames: '{}', schemaMappings: JSON.stringify({ Invoice: entry }) });

  it('converts an existing-tables mapping at once', () => {
    const cfg = normalizeDatabaseConfig(old({ mode: 'existing', table: 'T', columnMap: '{"a":"A"}', columnNames: '{"a":"STALE"}', excludedFields: '["a"]', childTables: JSON.stringify({ Lines: { table: 'L', keyColumn: 'K', columnMap: { x: 'X' } } }) }));
    expect([cfg.mode, cfg.addMissingColumns, cfg.columnNames]).toEqual([undefined, undefined, undefined]);
    const entry = readMappings(cfg).Invoice;
    expect(entry).toMatchObject({ table: 'T', columnMap: '{"a":"A"}', excludedFields: '[]', expectExisting: 'true' });
    expect(entry.mode).toBeUndefined();
    expect(JSON.parse(entry.childTables).Lines).toMatchObject({ expectExisting: true, excluded: [] });
  });

  it('keeps a create-tables mapping as it is until its tables are checked, then hands unmarked tables to Bold IDP', () => {
    const cfg = normalizeDatabaseConfig(old({ mode: 'create', table: 'T', columnNames: '{"a":"A"}', columnMap: '{"a":"STALE"}' }));
    expect(readMappings(cfg).Invoice).toMatchObject({ mode: 'create', columnMap: '{"a":"A"}' });
    // Saved before any check: the server still reads the names where the older setting kept them.
    expect(readMappings(prepareDatabaseConfigForSave(cfg)).Invoice.columnNames).toBe('{"a":"A"}');

    const checked = resolveLegacyCreate(readMappings(cfg).Invoice, { main: table('T', false, [col('A')]), children: { Lines: table('L', true, []) } });
    expect(checked.entry.mode).toBeUndefined();
    expect(checked.manage).toEqual(['T']);
    expect(resolveLegacyCreate(readMappings(cfg).Invoice, { main: table('T', false, [], false), children: {} }).manage).toEqual([]);
  });
});

describe('one connection, one mapping per document schema', () => {
  it('keeps each schema table settings apart and validates them', () => {
    let cfg = defaultsFor('Database');
    cfg = { ...cfg, server: 's', database: 'd', schemaMappings: setMappingKey(cfg, 'Purchase Order', 'table', 'PurchaseOrders') };
    cfg = { ...cfg, schemaMappings: setMappingKey(cfg, 'Invoice', 'expectExisting', 'true') };
    expect(mappingView(cfg, 'Purchase Order').table).toBe('PurchaseOrders');
    expect(mappingView(cfg, 'Invoice').table).toBe('Invoice');
    expect(mappingView(cfg, 'Invoice').expectExisting).toBe('true');
    expect(mappingView(cfg, 'Invoice').mode).toBeUndefined();
    expect(Object.keys(readMappings(cfg))).toEqual(['Purchase Order', 'Invoice']);
    expect(validate('Database', 'x', cfg)).toBeNull();
    expect(validate('Database', 'x', { ...cfg, schemaMappings: setMappingKey(cfg, 'Invoice', 'table', 'bad name') })).toMatch(/^Invoice: enter a table name/);
  });
});
