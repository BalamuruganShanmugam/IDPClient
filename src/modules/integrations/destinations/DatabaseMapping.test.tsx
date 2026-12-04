import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DatabaseMapping } from './DatabaseMapping';
import { defaultsFor, effectiveColumnNames, mappingView, setMappingKey, readMappings, uniqueColumnName, validate, validateColumnNames } from './destinationConfig';

function Harness({ mode }: { mode: 'create' | 'existing' }) {
  const [cfg, setCfg] = useState<Record<string, string>>({ ...defaultsFor('Database'), mode });
  return (
    <>
      <DatabaseMapping fields={[]} cfg={cfg} set={(k, v) => setCfg((p) => ({ ...p, [k]: v }))} columns={[]} busy={false} onDiscover={() => undefined} />
      <output data-testid="cfg">{JSON.stringify(cfg)}</output>
    </>
  );
}
const cfgOf = () => JSON.parse(screen.getByTestId('cfg').textContent ?? '{}') as Record<string, string>;

describe('DatabaseMapping', () => {
  it('shows a hint before discovery and lets the user add a column by hand', async () => {
    render(<Harness mode="existing" />);
    expect(screen.getByText(/Click Auto Column Discovery/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('New column name'), 'Vendor');
    await userEvent.click(screen.getByRole('button', { name: '+ Add Column' }));
    await userEvent.selectOptions(screen.getByLabelText('Field for Vendor'), 'vendorName');
    expect(JSON.parse(cfgOf().columnMap)).toEqual({ vendorName: 'Vendor' });
    // Values are written by their schema type: there is no format to choose.
    expect(screen.queryByLabelText('Format for Vendor')).toBeNull();
  });

  it('rejects an unsafe column name', async () => {
    render(<Harness mode="existing" />);
    await userEvent.type(screen.getByLabelText('New column name'), 'a;DROP');
    await userEvent.click(screen.getByRole('button', { name: '+ Add Column' }));
    expect(screen.getByRole('alert')).toHaveTextContent('letters, numbers and underscores');
  });

  it('shows the new table columns and no separate line items table', () => {
    render(<Harness mode="create" />);
    expect(screen.queryByText('Line Items Table')).toBeNull();
    expect(cfgOf().lineItemsTable).toBeUndefined();
    expect(screen.getByRole('table', { name: 'New table columns' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Create missing columns automatically/)).toBeNull();
  });

  it('offers the auto-create option for an existing table', async () => {
    render(<Harness mode="existing" />);
    await userEvent.click(screen.getByLabelText(/Create missing columns automatically/));
    expect(cfgOf().addMissingColumns).toBe('false');
  });
});

describe('new table column names', () => {
  it('uses the server rule for default names: unsafe characters become _, a leading digit gets F_, repeats get _2', () => {
    const used = new Set<string>();
    expect(uniqueColumnName('Invoice Number', used)).toBe('Invoice_Number');
    expect(uniqueColumnName('Amount (2)', used)).toBe('Amount_2');
    expect(uniqueColumnName('Invoice-Number', used)).toBe('Invoice_Number_2');
    expect(uniqueColumnName('1st', used)).toBe('F_1st');
    expect(effectiveColumnNames(['invoiceNumber', 'vendorName'], { vendorName: 'invoiceNumber' })).toEqual({ invoiceNumber: 'invoiceNumber', vendorName: 'invoiceNumber_2' });
  });

  it('shows the default name as the placeholder (no suggested column) and lets the user override it', async () => {
    render(<Harness mode="create" />);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Include', 'Extracted Field', 'Column Name']);
    const input = screen.getByLabelText('Column name for invoiceNumber') as HTMLInputElement;
    expect(input.value).toBe('');
    expect(input.placeholder).toBe('invoiceNumber');
    await userEvent.type(input, 'INV_NO');
    expect(JSON.parse(cfgOf().columnNames).invoiceNumber).toBe('INV_NO');
  });

  it('leaves out an unticked field; the other fields keep their default names', async () => {
    render(<Harness mode="create" />);
    await userEvent.click(screen.getByLabelText('Include invoiceNumber'));
    expect(JSON.parse(cfgOf().excludedFields)).toEqual(['invoiceNumber']);
    expect(screen.getByLabelText('Column name for invoiceNumber')).toBeDisabled();
    expect(effectiveColumnNames(['invoiceNumber', 'vendor name'], {}, ['invoiceNumber'])).toEqual({ 'vendor name': 'vendor_name' });
    await userEvent.click(screen.getByRole('button', { name: 'Exclude all' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Include at least one field');
    await userEvent.click(screen.getByRole('button', { name: 'Include all' }));
    expect(JSON.parse(cfgOf().excludedFields)).toEqual([]);
  });

  it('rejects unsafe or repeated column names', () => {
    expect(validateColumnNames({ ...defaultsFor('Database'), columnNames: '{"a":"x y"}' })).toMatch(/letters/);
    expect(validateColumnNames({ ...defaultsFor('Database'), columnNames: '{"a":"X","b":"x"}' })).toMatch(/different/);
    expect(validateColumnNames({ ...defaultsFor('Database'), columnNames: '{"a":"X"}' })).toBeNull();
  });
});

describe('one connection, one mapping per document schema', () => {
  it('keeps each schema table settings apart and validates them', () => {
    let cfg = defaultsFor('Database');
    cfg = { ...cfg, server: 's', database: 'd', schemaMappings: setMappingKey(cfg, 'Purchase Order', 'table', 'PurchaseOrders') };
    cfg = { ...cfg, schemaMappings: setMappingKey(cfg, 'Invoice', 'mode', 'existing') };
    expect(mappingView(cfg, 'Purchase Order').table).toBe('PurchaseOrders');
    expect(mappingView(cfg, 'Invoice').table).toBe('Invoice');
    expect(mappingView(cfg, 'Invoice').mode).toBe('existing');
    expect(Object.keys(readMappings(cfg))).toEqual(['Purchase Order', 'Invoice']);
    expect(validate('Database', 'x', cfg)).toBeNull();
    expect(validate('Database', 'x', { ...cfg, schemaMappings: setMappingKey(cfg, 'Invoice', 'table', 'bad name') })).toMatch(/^Invoice: enter a table name/);
  });
});
