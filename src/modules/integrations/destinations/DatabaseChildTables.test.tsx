import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DatabaseMapping } from './DatabaseMapping';
import { defaultsFor, initialChildTables, readChildTables, validate, validateChildTables, type ChildTableSetting } from './destinationConfig';
import { splitSchemaFields, type ChildSource } from '../hooks/useSchemaOptions';
import type { DatabaseColumnInfo, DatabaseInspection, DatabaseSchemaChange, DatabaseTableInfo } from './databaseTables';

// ABBYY FlexiCapture database export: each schema table goes to its own table, linked by a key.
const SCHEMA = [
  { name: 'InvoiceNumber', type: 'string' },
  { name: 'TotalAmount', type: 'number' },
  { name: 'LineItems', displayName: 'Line Items', type: 'table', children: [{ name: 'Description', type: 'string' }, { name: 'Amount', type: 'number' }] },
  { name: 'Accounts', type: 'object', children: [
    { name: 'AccountNumber', type: 'string' },
    { name: 'Transactions', type: 'table', children: [{ name: 'Date', type: 'date' }] },
  ] },
];

describe('splitSchemaFields', () => {
  it('keeps simple fields for the main table and lists every table, including those inside a group, as a child source', () => {
    const { fields, childSources } = splitSchemaFields(SCHEMA);
    expect(fields.map((f) => f.name)).toEqual(['InvoiceNumber', 'TotalAmount']);
    expect(childSources.map((s) => [s.name, s.kind, s.columns.map((c) => c.name)])).toEqual([
      ['LineItems', 'table', ['Description', 'Amount']],
      ['Accounts.Transactions', 'table', ['Date']],
    ]);
  });
});

const SOURCES: ChildSource[] = splitSchemaFields(SCHEMA).childSources;

describe('child table settings', () => {
  it('gives every source its own table named after the main table and the schema part', () => {
    const tables = initialChildTables({ table: 'Invoices', linkField: 'InvoiceNumber' }, SOURCES);
    // No key column: Bold IDP's own tables link rows to their document by IdpDocumentId.
    expect(tables.LineItems).toEqual({ table: 'Invoices_LineItems', keyColumn: '', columnMap: { Description: '', Amount: '' } });
    expect(tables['Accounts.Transactions'].table).toBe('Invoices_Accounts_Transactions');
  });

  it('keeps stored settings', () => {
    const stored: Record<string, ChildTableSetting> = { LineItems: { table: 'Mine', keyColumn: 'K', columnMap: { Amount: 'A' } } };
    expect(initialChildTables({ table: 'Invoices', childTables: JSON.stringify(stored) }, SOURCES).LineItems).toEqual(stored.LineItems);
  });

  it('checks each child table that will be written', () => {
    const cfgWith = (lines: Partial<ChildTableSetting>) => ({ table: 'Invoices', childTables: JSON.stringify({ LineItems: { table: 'Lines', keyColumn: 'InvoiceNo', columnMap: { Amount: 'Amount' }, ...lines } }) });
    expect(validateChildTables(cfgWith({}))).toBeNull();
    expect(validateChildTables(cfgWith({ table: '' }))).toBeNull();
    expect(validateChildTables(cfgWith({ table: 'bad name' }))).toBe('LineItems: table name can use letters, numbers and underscores only.');
    expect(validateChildTables(cfgWith({ table: 'invoices' }))).toBe('LineItems: use a table name of its own.');
    expect(validateChildTables(cfgWith({ keyColumn: '' }))).toBeNull();
    expect(validateChildTables(cfgWith({ keyColumn: 'bad name' }))).toBe('LineItems: the key column can use letters, numbers and underscores only.');
    // A blank column is the field's own name (for a table Bold IDP creates or manages).
    expect(validateChildTables(cfgWith({ columnMap: { Amount: '' } }))).toBeNull();
    expect(validateChildTables(cfgWith({ columnMap: { Amount: 'IdpRowNumber' } }))).toBe('LineItems: IdpRowNumber is a column Bold IDP keeps for itself; choose another name.');
    expect(validateChildTables(cfgWith({ columnMap: { Amount: 'X', Description: 'x' } }))).toBe('LineItems: each column name, including the key and item number columns, must be different.');
    // A blank column named like the key column gets a name of its own (InvoiceNo_2), as on the server.
    expect(validateChildTables(cfgWith({ columnMap: { Amount: '', InvoiceNo: '' } }))).toBeNull();
    expect(validateChildTables(cfgWith({ columnMap: { Amount: 'InvoiceNo' } }))).toBe('LineItems: each column name, including the key and item number columns, must be different.');
    expect(validateChildTables(cfgWith({ itemColumn: 'Amount' }))).toBe('LineItems: each column name, including the key and item number columns, must be different.');
    expect(validateChildTables(cfgWith({ itemColumn: 'bad name' }))).toBe('LineItems: the item number column can use letters, numbers and underscores only.');
  });

  it('validates the child tables of each schema mapping', () => {
    const base = { ...defaultsFor('Database'), server: 's', database: 'd' };
    const mapping = { table: 'Invoices', childTables: JSON.stringify({ LineItems: { table: 'x;drop', keyColumn: 'K', columnMap: { A: 'A' } } }) };
    expect(validate('Database', 'Db', { ...base, schemaMappings: JSON.stringify({ Invoice: mapping }) })).toBe('Invoice: LineItems: table name can use letters, numbers and underscores only.');
  });
});

const col = (name: string, extra: Partial<DatabaseColumnInfo> = {}): DatabaseColumnInfo =>
  ({ name, type: 'nvarchar', isPrimaryKey: false, nullable: true, hasDefault: false, generated: false, required: false, ...extra });
const tbl = (name: string, managed: boolean, columns: DatabaseColumnInfo[], exists = true): DatabaseTableInfo => ({ table: name, exists, managed, columns });

function Harness({ sources = SOURCES, children = {}, linkField = 'InvoiceNumber' }: { sources?: ChildSource[]; children?: DatabaseInspection['children']; linkField?: string }) {
  const [cfg, setCfg] = useState<Record<string, string>>({ ...defaultsFor('Database'), table: 'Invoices', linkField });
  const [pending, setPending] = useState<DatabaseSchemaChange[]>([]);
  const inspection: DatabaseInspection = { main: tbl('Invoices', false, [], false), children };
  return (
    <>
      <DatabaseMapping fields={splitSchemaFields(SCHEMA).fields} childSources={sources} cfg={cfg} set={(k, v) => setCfg((p) => ({ ...p, [k]: v }))} inspection={inspection} pending={pending} onPending={setPending} />
      <output data-testid="cfg">{JSON.stringify(cfg)}</output>
      <output data-testid="pending">{JSON.stringify(pending)}</output>
    </>
  );
}
const stored = () => readChildTables(JSON.parse(screen.getByTestId('cfg').textContent ?? '{}') as Record<string, string>);
const pendingOf = () => JSON.parse(screen.getByTestId('pending').textContent ?? '[]') as DatabaseSchemaChange[];

describe('DatabaseMapping child tables', () => {
  it('shows one child table per schema table and stores their defaults', () => {
    render(<Harness />);
    for (const name of ['LineItems', 'Accounts.Transactions']) expect(screen.getByRole('group', { name: `Child table for ${name}` })).toBeInTheDocument();
    expect(stored().LineItems).toMatchObject({ table: 'Invoices_LineItems', keyColumn: '', columnMap: { Description: '', Amount: '' } });
    // New tables are Bold IDP's own: no key value or key column to fill in.
    expect(screen.queryByLabelText('Key Value (document field)')).toBeNull();
    expect(screen.queryByLabelText(/Key Column/)).toBeNull();
    const amount = screen.getByLabelText('Column for LineItems.Amount') as HTMLInputElement;
    expect(amount.value).toBe('');
    expect(amount.placeholder).toBe('Amount');
  });

  it('saves a renamed table and column', async () => {
    render(<Harness />);
    const lines = screen.getByRole('group', { name: 'Child table for LineItems' });
    await userEvent.clear(within(lines).getByLabelText('Table'));
    await userEvent.type(within(lines).getByLabelText('Table'), 'InvoiceLines');
    await userEvent.type(screen.getByLabelText('Column for LineItems.Amount'), 'LineAmount');
    expect(stored().LineItems).toMatchObject({ table: 'InvoiceLines', keyColumn: '', columnMap: { Description: '', Amount: 'LineAmount' } });
  });

  it('leaves an unticked column out', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByLabelText('Include LineItems.Description'));
    expect(stored().LineItems.excluded).toEqual(['Description']);
    expect(screen.getByLabelText('Column for LineItems.Description')).toBeDisabled();
    expect(validateChildTables({ table: 'Invoices', childTables: JSON.stringify({ LineItems: { table: 'L', keyColumn: 'K', columnMap: { A: '' }, excluded: ['A'] } }) }))
      .toBe('LineItems: include at least one column, or clear the table name to skip it.');
    await userEvent.click(screen.getByLabelText('Include LineItems.Description'));
    expect(stored().LineItems.excluded).toEqual([]);
  });

  it("maps fields and the key column to the columns of someone else's child table and shows what is missing", async () => {
    const erp = tbl('Invoices_LineItems', false, [col('InvoiceNo'), col('LineAmount'), col('LineNo', { required: true, nullable: false })]);
    render(<Harness children={{ LineItems: erp }} />);
    const lines = screen.getByRole('group', { name: 'Child table for LineItems' });
    expect(within(lines).getByText('Existing table')).toBeInTheDocument();
    await userEvent.selectOptions(within(lines).getByLabelText('Column for LineItems.Amount'), 'LineAmount');
    expect(within(lines).getByRole('alert')).toHaveTextContent('Choose the key column of Invoices_LineItems');
    await userEvent.selectOptions(within(lines).getByLabelText('Key Column *'), 'InvoiceNo');
    expect(stored().LineItems).toMatchObject({ keyColumn: 'InvoiceNo', columnMap: { Amount: 'LineAmount' } });
    expect(within(lines).getByRole('alert')).toHaveTextContent('LineNo needs a value');
    expect(within(lines).getByRole('alert')).not.toHaveTextContent('Choose the key column');
    expect(screen.getByLabelText('Key Value (document field)')).toHaveValue('InvoiceNumber');
    await userEvent.click(within(lines).getByRole('switch', { name: /Let Bold IDP manage this table/ }));
    expect(pendingOf()).toEqual([{ kind: 'manage', table: 'Invoices_LineItems' }]);
  });

  it('asks to rename a column of a managed child table that holds data', async () => {
    render(<Harness children={{ LineItems: tbl('Invoices_LineItems', true, [col('InvoiceNumber'), col('Description'), col('Amount')]) }} />);
    await userEvent.type(screen.getByLabelText('Column for LineItems.Amount'), 'LineAmount');
    await userEvent.tab();
    await userEvent.click(screen.getByRole('button', { name: 'Rename the column (recommended)' }));
    expect(pendingOf()).toEqual([{ kind: 'renameColumn', table: 'Invoices_LineItems', from: 'Amount', to: 'LineAmount' }]);
  });

  it('skips a source when its table name is cleared', async () => {
    render(<Harness />);
    const items = screen.getByRole('group', { name: 'Child table for LineItems' });
    await userEvent.clear(within(items).getByLabelText('Table'));
    expect(stored().LineItems.table).toBe('');
    expect(within(items).queryByRole('table')).toBeNull();
    expect(within(items).queryByLabelText(/Key Column/)).toBeNull();
  });

  it('shows no child tables for a schema without tables', () => {
    render(<Harness sources={[]} />);
    expect(screen.queryByRole('group', { name: /Child table for/ })).toBeNull();
  });

  it("a key value from another schema becomes a field of this schema (switching Invoice to Bank Statement)", async () => {
    const erp = tbl('Invoices_LineItems', false, [col('Ref')]);
    render(<Harness linkField="iban" children={{ LineItems: erp }} />);
    const select = await screen.findByLabelText('Key Value (document field)');
    expect(select).toHaveValue('InvoiceNumber');
    expect(within(select).queryByText(/not in this schema/)).toBeNull();
    expect(JSON.parse(screen.getByTestId('cfg').textContent ?? '{}').linkField).toBe('InvoiceNumber');
  });

  it('line-item tables named after the main table follow it when the main table name changes (issue: Invoice_Processing1)', async () => {
    render(<Harness />);
    expect(stored().LineItems.table).toBe('Invoices_LineItems');
    const main = screen.getByLabelText('Table Name *');
    await userEvent.clear(main);
    await userEvent.type(main, 'Bills');
    expect(stored().LineItems.table).toBe('Bills_LineItems');
    expect((within(screen.getByRole('group', { name: 'Child table for LineItems' })).getByLabelText('Table') as HTMLInputElement).value).toBe('Bills_LineItems');

    // A name of the user's own is kept.
    const lines = within(screen.getByRole('group', { name: 'Child table for LineItems' })).getByLabelText('Table');
    await userEvent.clear(lines);
    await userEvent.type(lines, 'MyLines');
    await userEvent.type(main, '2');
    expect(stored().LineItems.table).toBe('MyLines');
  });
});
