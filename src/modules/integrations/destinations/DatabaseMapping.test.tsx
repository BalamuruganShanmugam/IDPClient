import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DatabaseMapping } from './DatabaseMapping';
import { defaultsFor, mappingView, setMappingKey, readMappings, suggestColumn, validate, validateColumnNames, validateLineItems } from './destinationConfig';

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
    await userEvent.selectOptions(screen.getByLabelText('Format for Vendor'), 'upper');
    expect(JSON.parse(cfgOf().columnMap)).toEqual({ vendorName: 'Vendor' });
    expect(JSON.parse(cfgOf().columnFormats)).toEqual({ vendorName: 'upper' });
  });

  it('rejects an unsafe column name', async () => {
    render(<Harness mode="existing" />);
    await userEvent.type(screen.getByLabelText('New column name'), 'a;DROP');
    await userEvent.click(screen.getByRole('button', { name: '+ Add Column' }));
    expect(screen.getByRole('alert')).toHaveTextContent('letters, numbers and underscores');
  });

  it('shows the line items table by default and hides column mapping for a new table', () => {
    render(<Harness mode="create" />);
    expect(screen.queryByLabelText(/Export line items to a child table/)).toBeNull();
    expect(screen.getByLabelText('Line Items Table *')).toHaveValue('InvoiceLines');
    expect(JSON.parse(cfgOf().lineItemsMap).amount).toBe('Amount');
    expect(screen.getByRole('table', { name: 'New table columns' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Create missing columns automatically/)).toBeNull();
  });

  it('offers the auto-create option for an existing table', async () => {
    render(<Harness mode="existing" />);
    await userEvent.click(screen.getByLabelText(/Create missing columns automatically/));
    expect(cfgOf().addMissingColumns).toBe('true');
  });
});

describe('new table column names', () => {
  it('suggests a safe name, lets the user override it', async () => {
    expect(suggestColumn('Invoice No')).toBe('InvoiceNo');
    expect(suggestColumn('invoiceNumber')).toBe('InvoiceNumber');
    render(<Harness mode="create" />);
    await userEvent.type(screen.getByLabelText('Column name for invoiceNumber'), 'INV_NO');
    expect(JSON.parse(cfgOf().columnNames).invoiceNumber).toBe('INV_NO');
  });

  it('rejects unsafe or repeated column names', () => {
    expect(validateColumnNames({ ...defaultsFor('Database'), columnNames: '{"a":"x y"}' })).toMatch(/letters/);
    expect(validateColumnNames({ ...defaultsFor('Database'), columnNames: '{"a":"X","b":"x"}' })).toMatch(/different/);
    expect(validateColumnNames({ ...defaultsFor('Database'), columnNames: '{"a":"X"}' })).toBeNull();
  });
});

describe('line items validation', () => {
  it('requires a safe table, key and at least one column', () => {
    const base = { ...defaultsFor('Database'), lineItemsTable: 'Lines', lineItemsKey: 'Key', lineItemsMap: '{}' };
    expect(validateLineItems(base)).toMatch(/Map at least one/);
    expect(validateLineItems({ ...base, lineItemsTable: 'a b' })).toMatch(/table name/);
    expect(validateLineItems({ ...base, lineItemsMap: '{"amount":"Amount"}' })).toBeNull();
    expect(validate('Database', 'x', { ...base, server: 's', database: 'd', schemaMappings: JSON.stringify({ Invoice: { table: 'T', lineItemsTable: 'Lines', lineItemsKey: 'K', lineItemsMap: '{}' } }) })).toMatch(/Invoice: Map at least one/);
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
