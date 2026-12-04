import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DatabaseMapping } from './DatabaseMapping';
import { defaultsFor, initialChildTables, readChildTables, validate, validateChildTables, type ChildTableSetting } from './destinationConfig';
import { splitSchemaFields, type ChildSource } from '../hooks/useSchemaOptions';
import type { DiscoveredColumn } from './destinationsApi';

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
    expect(tables.LineItems).toEqual({ table: 'Invoices_LineItems', keyColumn: 'InvoiceNumber', columnMap: { Description: '', Amount: '' }, formats: {} });
    expect(tables['Accounts.Transactions'].table).toBe('Invoices_Accounts_Transactions');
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
    // Create Tables mode: a blank column is the field's own name. Existing Tables mode: blank is not mapped.
    expect(validateChildTables(cfgWith({ columnMap: { Amount: '' } }))).toBeNull();
    expect(validateChildTables({ ...cfgWith({ columnMap: { Amount: '' } }), mode: 'existing' })).toBe('LineItems: map at least one field to a column, or clear the table name to skip it.');
    expect(validateChildTables(cfgWith({ columnMap: { Amount: 'X', Description: 'x' } }))).toBe('LineItems: each column name, including the key and item number columns, must be different.');
    expect(validateChildTables(cfgWith({ columnMap: { Amount: '', InvoiceNo: '' } }))).toBe('LineItems: each column name, including the key and item number columns, must be different.');
    expect(validateChildTables(cfgWith({ columnMap: { Amount: 'InvoiceNo' } }))).toBe('LineItems: each column name, including the key and item number columns, must be different.');
    expect(validateChildTables(cfgWith({ itemColumn: 'Amount' }))).toBe('LineItems: each column name, including the key and item number columns, must be different.');
    expect(validateChildTables(cfgWith({ itemColumn: 'bad name' }))).toBe('LineItems: the item number column can use letters, numbers and underscores only.');
  });

  it('validates the child tables of each schema mapping', () => {
    const base = { ...defaultsFor('Database'), server: 's', database: 'd' };
    const mapping = { mode: 'create', table: 'Invoices', childTables: JSON.stringify({ LineItems: { table: 'x;drop', keyColumn: 'K', columnMap: { A: 'A' }, formats: {} } }) };
    expect(validate('Database', 'Db', { ...base, schemaMappings: JSON.stringify({ Invoice: mapping }) })).toBe('Invoice: LineItems: table name can use letters, numbers and underscores only.');
  });
});

function Harness({ mode, sources = SOURCES, onDiscoverTable }: { mode: 'create' | 'existing'; sources?: ChildSource[]; onDiscoverTable?: (table: string) => Promise<DiscoveredColumn[]> }) {
  const [cfg, setCfg] = useState<Record<string, string>>({ ...defaultsFor('Database'), table: 'Invoices', linkField: 'InvoiceNumber', mode });
  return (
    <>
      <DatabaseMapping fields={splitSchemaFields(SCHEMA).fields} childSources={sources} cfg={cfg} set={(k, v) => setCfg((p) => ({ ...p, [k]: v }))} columns={[]} busy={false} onDiscover={() => undefined} onDiscoverTable={onDiscoverTable} />
      <output data-testid="cfg">{JSON.stringify(cfg)}</output>
    </>
  );
}
const stored = () => readChildTables(JSON.parse(screen.getByTestId('cfg').textContent ?? '{}') as Record<string, string>);

describe('DatabaseMapping child tables', () => {
  it('shows one child table per schema table and stores their defaults', () => {
    render(<Harness mode="create" />);
    expect(screen.queryByText('Line Items Table')).toBeNull();
    for (const name of ['LineItems', 'Accounts.Transactions']) expect(screen.getByRole('group', { name: `Child table for ${name}` })).toBeInTheDocument();
    expect(stored().LineItems).toMatchObject({ table: 'Invoices_LineItems', keyColumn: 'InvoiceNumber', columnMap: { Description: '', Amount: '' } });
    const amount = screen.getByLabelText('Column for LineItems.Amount') as HTMLInputElement;
    expect(amount.value).toBe('');
    expect(amount.placeholder).toBe('Amount');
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
    expect(stored().LineItems).toMatchObject({ table: 'InvoiceLines', keyColumn: 'InvoiceNo', columnMap: { Description: '', Amount: 'LineAmount' } });
  });

  it('offers a format per column for new tables too', async () => {
    render(<Harness mode="create" />);
    await userEvent.selectOptions(screen.getByLabelText('Format for LineItems.Amount'), 'number:2');
    expect(stored().LineItems.formats).toEqual({ Amount: 'number:2' });
  });

  it('discovers the columns of an existing child table and maps fields and the key column to them', async () => {
    const discover = vi.fn(async () => [
      { name: 'InvoiceNo', type: 'nvarchar', isPrimaryKey: false },
      { name: 'LineAmount', type: 'decimal', isPrimaryKey: false },
      { name: 'LineDate', type: 'date', isPrimaryKey: false },
    ]);
    render(<Harness mode="existing" onDiscoverTable={discover} />);
    const lines = screen.getByRole('group', { name: 'Child table for LineItems' });
    await userEvent.click(within(lines).getByRole('button', { name: 'Discover Columns' }));
    expect(discover).toHaveBeenCalledWith('Invoices_LineItems');
    expect(await within(lines).findByText('Found 3 column(s).')).toBeInTheDocument();
    await userEvent.selectOptions(within(lines).getByLabelText('Column for LineItems.Amount'), 'LineAmount');
    await userEvent.selectOptions(within(lines).getByLabelText('Key Column'), 'InvoiceNo');
    expect(stored().LineItems).toMatchObject({ keyColumn: 'InvoiceNo', columnMap: { Amount: 'LineAmount' } });
  });

  it('warns when a non-ISO date format goes to a date column', async () => {
    const discover = vi.fn(async () => [{ name: 'LineDate', type: 'date', isPrimaryKey: false }]);
    render(<Harness mode="existing" onDiscoverTable={discover} />);
    const txns = screen.getByRole('group', { name: 'Child table for Accounts.Transactions' });
    await userEvent.click(within(txns).getByRole('button', { name: 'Discover Columns' }));
    await userEvent.selectOptions(await within(txns).findByLabelText('Column for Accounts.Transactions.Date'), 'LineDate');
    await userEvent.selectOptions(within(txns).getByLabelText('Format for Accounts.Transactions.Date'), 'date:dd/MM/yyyy');
    expect(within(txns).getByText(/the database may reject this format/)).toBeInTheDocument();
  });

  it('skips a source when its table name is cleared', async () => {
    render(<Harness mode="create" />);
    const pos = screen.getByRole('group', { name: 'Child table for LineItems' });
    await userEvent.clear(within(pos).getByLabelText('Table'));
    expect(stored().LineItems.table).toBe('');
    expect(within(pos).queryByRole('table')).toBeNull();
    expect(within(pos).getByLabelText('Key Column')).toBeDisabled();
  });

  it('offers a format per column for existing tables, as ABBYY does', async () => {
    render(<Harness mode="existing" />);
    // Existing tables start unmapped: a column is chosen first, then its format.
    expect(screen.getByLabelText('Format for LineItems.Amount')).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Column for LineItems.Amount'), 'LineAmount');
    await userEvent.selectOptions(screen.getByLabelText('Format for LineItems.Amount'), 'number:2');
    expect(stored().LineItems.formats).toEqual({ Amount: 'number:2' });
  });

  it('shows no child tables for a schema without tables', () => {
    render(<Harness mode="create" sources={[]} />);
    expect(screen.queryByText('Line Items Table')).toBeNull();
    expect(screen.queryByRole('group', { name: /Child table for/ })).toBeNull();
  });
});
