import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DatabaseMapping } from './DatabaseMapping';
import { defaultsFor, initialChildTables, readChildTables, validate, validateChildTables, type ChildTableSetting } from './destinationConfig';
import { splitSchemaFields, type ChildSource } from '../hooks/useSchemaOptions';

// ABBYY FlexiCapture database export: each schema table, group and multiple-items field goes to its own table, linked by a key.
const SCHEMA = [
  { name: 'InvoiceNumber', type: 'string' },
  { name: 'TotalAmount', type: 'currency' },
  { name: 'PoNumbers', displayName: 'PO Numbers', type: 'string', multipleItems: true },
  { name: 'LineItems', displayName: 'Line Items', type: 'table', children: [{ name: 'Description', type: 'string' }, { name: 'Amount', type: 'currency' }] },
  { name: 'Accounts', type: 'object', multipleItems: true, children: [
    { name: 'AccountNumber', type: 'string' },
    { name: 'Transactions', type: 'table', children: [{ name: 'Date', type: 'date' }] },
  ] },
];

describe('splitSchemaFields', () => {
  it('keeps simple fields for the main table and lists every table, group and multiple-items field as a child source', () => {
    const { fields, childSources } = splitSchemaFields(SCHEMA);
    expect(fields.map((f) => f.name)).toEqual(['InvoiceNumber', 'TotalAmount']);
    expect(childSources.map((s) => [s.name, s.kind, s.columns.map((c) => c.name)])).toEqual([
      ['PoNumbers', 'multiple', ['PoNumbers']],
      ['LineItems', 'table', ['Description', 'Amount']],
      ['Accounts', 'group', ['AccountNumber']],
      ['Accounts.Transactions', 'table', ['Date']],
    ]);
  });
});

const SOURCES: ChildSource[] = splitSchemaFields(SCHEMA).childSources;

describe('child table settings', () => {
  it('gives every source its own table named after the main table and the schema part', () => {
    const tables = initialChildTables({ table: 'Invoices', linkField: 'InvoiceNumber' }, SOURCES);
    expect(tables.LineItems).toEqual({ table: 'Invoices_LineItems', keyColumn: 'InvoiceNumber', columnMap: { Description: 'Description', Amount: 'Amount' }, formats: {} });
    expect(tables['Accounts.Transactions'].table).toBe('Invoices_Accounts_Transactions');
  });

  it('carries a mapping saved before child tables over to the line items table', () => {
    const cfg = { table: 'Invoices', lineItemsTable: 'InvoiceLines', lineItemsKey: 'InvoiceNo', lineItemsMap: JSON.stringify({ description: 'Descr', quantity: 'Qty' }), lineItemsFormats: JSON.stringify({ description: 'upper' }) };
    const tables = initialChildTables(cfg, SOURCES);
    expect(tables.LineItems).toEqual({ table: 'InvoiceLines', keyColumn: 'InvoiceNo', columnMap: { Description: 'Descr', Amount: '' }, formats: { Description: 'upper' } });
    expect(tables.PoNumbers.table).toBe('Invoices_PoNumbers');
  });

  it('keeps stored settings', () => {
    const stored: Record<string, ChildTableSetting> = { LineItems: { table: 'Mine', keyColumn: 'K', columnMap: { Amount: 'A' }, formats: {} } };
    expect(initialChildTables({ table: 'Invoices', childTables: JSON.stringify(stored) }, SOURCES).LineItems).toEqual(stored.LineItems);
  });

  it('checks each child table that will be written', () => {
    const cfgWith = (lines: Partial<ChildTableSetting>) => ({ table: 'Invoices', childTables: JSON.stringify({ LineItems: { table: 'Lines', keyColumn: 'InvoiceNo', columnMap: { Amount: 'Amount' }, formats: {}, ...lines } }) });
    expect(validateChildTables(cfgWith({}))).toBeNull();
    expect(validateChildTables(cfgWith({ table: '' }))).toBeNull();
    expect(validateChildTables(cfgWith({ table: 'bad name' }))).toBe('LineItems: table name can use letters, numbers and underscores only.');
    expect(validateChildTables(cfgWith({ table: 'invoices' }))).toBe('LineItems: use a table name of its own.');
    expect(validateChildTables(cfgWith({ keyColumn: '' }))).toBe('LineItems: enter a valid key column.');
    expect(validateChildTables(cfgWith({ columnMap: { Amount: '' } }))).toBe('LineItems: map at least one field to a column, or clear the table name to skip it.');
    expect(validateChildTables(cfgWith({ columnMap: { Amount: 'InvoiceNo' } }))).toBe('LineItems: each column name, including the key column, must be different.');
  });

  it('validates child tables instead of the old line items table when they are set', () => {
    const base = { ...defaultsFor('Database'), server: 's', database: 'd' };
    const mapping = { mode: 'create', table: 'Invoices', lineItemsTable: 'bad name', childTables: JSON.stringify({ LineItems: { table: 'x;drop', keyColumn: 'K', columnMap: { A: 'A' }, formats: {} } }) };
    expect(validate('Database', 'Db', { ...base, schemaMappings: JSON.stringify({ Invoice: mapping }) })).toBe('Invoice: LineItems: table name can use letters, numbers and underscores only.');
  });
});

function Harness({ mode, sources = SOURCES }: { mode: 'create' | 'existing'; sources?: ChildSource[] }) {
  const [cfg, setCfg] = useState<Record<string, string>>({ ...defaultsFor('Database'), table: 'Invoices', linkField: 'InvoiceNumber', mode });
  return (
    <>
      <DatabaseMapping fields={splitSchemaFields(SCHEMA).fields} childSources={sources} cfg={cfg} set={(k, v) => setCfg((p) => ({ ...p, [k]: v }))} columns={[]} busy={false} onDiscover={() => undefined} />
      <output data-testid="cfg">{JSON.stringify(cfg)}</output>
    </>
  );
}
const stored = () => readChildTables(JSON.parse(screen.getByTestId('cfg').textContent ?? '{}') as Record<string, string>);

describe('DatabaseMapping child tables', () => {
  it('shows one child table per schema table, group and multiple-items field and stores their defaults', () => {
    render(<Harness mode="create" />);
    expect(screen.queryByText('Line Items Table')).toBeNull();
    for (const name of ['PoNumbers', 'LineItems', 'Accounts', 'Accounts.Transactions']) expect(screen.getByRole('group', { name: `Child table for ${name}` })).toBeInTheDocument();
    // The line items table keeps the mapping's existing line-items table; the other sources get tables of their own.
    expect(stored().LineItems).toMatchObject({ table: 'InvoiceLines', keyColumn: 'InvoiceNumber', columnMap: { Description: 'Description', Amount: 'Amount' } });
    expect(stored().PoNumbers.table).toBe('Invoices_PoNumbers');
    expect((screen.getByLabelText('Column for LineItems.Amount') as HTMLInputElement).value).toBe('Amount');
  });

  it('saves a renamed table, key column and column', async () => {
    render(<Harness mode="create" />);
    const lines = screen.getByRole('group', { name: 'Child table for LineItems' });
    await userEvent.clear(within(lines).getByLabelText('Table'));
    await userEvent.type(within(lines).getByLabelText('Table'), 'InvoiceLines');
    await userEvent.clear(within(lines).getByLabelText('Key Column'));
    await userEvent.type(within(lines).getByLabelText('Key Column'), 'InvoiceNo');
    await userEvent.clear(screen.getByLabelText('Column for LineItems.Amount'));
    await userEvent.type(screen.getByLabelText('Column for LineItems.Amount'), 'LineAmount');
    expect(stored().LineItems).toMatchObject({ table: 'InvoiceLines', keyColumn: 'InvoiceNo', columnMap: { Description: 'Description', Amount: 'LineAmount' } });
  });

  it('skips a source when its table name is cleared', async () => {
    render(<Harness mode="create" />);
    const pos = screen.getByRole('group', { name: 'Child table for PoNumbers' });
    await userEvent.clear(within(pos).getByLabelText('Table'));
    expect(stored().PoNumbers.table).toBe('');
    expect(within(pos).queryByRole('table')).toBeNull();
    expect(within(pos).getByLabelText('Key Column')).toBeDisabled();
  });

  it('offers a format per column for existing tables, as ABBYY does', async () => {
    render(<Harness mode="existing" />);
    await userEvent.selectOptions(screen.getByLabelText('Format for LineItems.Amount'), 'number:2');
    expect(stored().LineItems.formats).toEqual({ Amount: 'number:2' });
  });

  it('keeps the line items table for a schema without tables, groups or multiple-items fields', () => {
    render(<Harness mode="create" sources={[]} />);
    expect(screen.getByText('Line Items Table')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Child table for/ })).toBeNull();
  });
});
