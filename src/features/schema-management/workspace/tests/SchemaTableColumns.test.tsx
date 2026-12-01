import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

vi.mock('@syncfusion/ej2-react-buttons', () => ({
  ButtonComponent: ({ children, onClick, disabled, 'aria-label': ariaLabel }: { children?: React.ReactNode; onClick?: () => void; disabled?: boolean; 'aria-label'?: string }) => <button type="button" disabled={disabled} onClick={onClick} aria-label={ariaLabel}>{children}</button>,
  CheckBoxComponent: ({ checked, disabled, change, 'aria-label': label }: { checked?: boolean; disabled?: boolean; change?: (a: { checked: boolean }) => void; 'aria-label'?: string }) => <input type="checkbox" aria-label={label} defaultChecked={checked} disabled={disabled} onChange={(e) => change?.({ checked: e.target.checked })} />,
}));
vi.mock('@syncfusion/ej2-react-inputs', () => ({
  TextBoxComponent: ({ value, readonly, change, htmlAttributes }: { value?: string; readonly?: boolean; change?: (a: { value: string }) => void; htmlAttributes?: Record<string, string> }) => <input defaultValue={value} readOnly={readonly} onChange={(e) => change?.({ value: e.target.value })} {...htmlAttributes} />,
}));
vi.mock('@syncfusion/ej2-react-dropdowns', () => ({
  DropDownListComponent: ({ dataSource, fields, value, readonly, change, htmlAttributes }: { dataSource?: Array<string | { [key: string]: string }>; fields?: { text?: string; value?: string }; value?: string; readonly?: boolean; change?: (a: { value: string }) => void; htmlAttributes?: Record<string, string> }) => {
    const getValue = (item: string | { [key: string]: string }) => (typeof item === 'string' ? item : item[fields?.value ?? 'value']);
    const getText = (item: string | { [key: string]: string }) => (typeof item === 'string' ? item : item[fields?.text ?? 'text']);
    return <select defaultValue={value} disabled={readonly} onChange={(e) => change?.({ value: e.target.value })} {...htmlAttributes}>{dataSource?.map((item) => <option key={getValue(item)} value={getValue(item)}>{getText(item)}</option>)}</select>;
  },
}));
vi.mock('@syncfusion/ej2-react-grids', async () => {
  const React = await import('react');
  type Col = { headerText?: string; template?: (row: unknown) => React.ReactNode };
  return {
    GridComponent: ({ children, dataSource }: { children?: React.ReactNode; dataSource?: unknown[] }) => {
      const cols: Col[] = [];
      React.Children.forEach(children, (c) => React.Children.forEach((c as React.ReactElement<{ children?: React.ReactNode }>).props?.children, (d) => { if (d) cols.push((d as React.ReactElement<Col>).props); }));
      return <div role="grid">{cols.map((c) => <div key={c.headerText} role="columnheader">{c.headerText}</div>)}{dataSource?.map((row, i) => <div key={i} role="row">{cols.map((c) => <div key={c.headerText} role="gridcell">{c.template?.(row)}</div>)}</div>)}</div>;
    },
    ColumnsDirective: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    ColumnDirective: () => null,
    Inject: () => null, Resize: () => null,
  };
});

import { SchemaPackageEditor } from '../SchemaPackageEditor';

type SavedField = { name: string; dataType?: string; multipleItems?: boolean; displayOrder?: number; children?: SavedField[] };

const SCHEMA_WITH_TABLE = JSON.stringify({
  fields: [
    { name: 'InvoiceNumber', type: 'string', required: true },
    { name: 'PoNumbers', type: 'string', multipleItems: true },
    { name: 'LineItems', type: 'table', children: [
      { name: 'Description', type: 'string', required: true },
      { name: 'Quantity', type: 'number' },
      { name: 'Amount', type: 'currency', required: true },
    ] },
  ],
});

// FR-7D.1: tables with columns, groups and "Allow multiple items", following the ABBYY Vantage field model.
describe('SchemaPackageEditor tables, groups and multiple items', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => { server.restore(); vi.restoreAllMocks(); });

  async function openWith(json = SCHEMA_WITH_TABLE) {
    render(<SchemaPackageEditor packageId="invoice-processing" onClose={vi.fn()} />);
    await screen.findByRole('region', { name: 'Schema editor' });
    await screen.findByRole('grid');
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.change(screen.getByLabelText('JSON editor'), { target: { value: json } });
    fireEvent.click(screen.getByRole('button', { name: 'Visual' }));
  }

  async function savedFields(): Promise<SavedField[]> {
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/schema$/)).toHaveLength(1));
    return (server.callsTo('PUT', /\/schema$/)[0].body as { fields: SavedField[] }).fields;
  }

  it('shows table columns as indented rows under the table, not as top-level fields', async () => {
    await openWith();
    expect(screen.getByLabelText('Name of LineItems.Quantity')).toBeInTheDocument();
    expect(screen.queryByLabelText('Name of Quantity')).toBeNull();
    const columnRow = screen.getByLabelText('Name of LineItems.Quantity').closest('tr')!;
    expect(columnRow).toHaveAttribute('data-depth', '1');
    expect(screen.getByText('3 columns')).toBeInTheDocument();
  });

  it('collapses and expands a table', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse LineItems' }));
    expect(screen.queryByLabelText('Name of LineItems.Quantity')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand LineItems' }));
    expect(screen.getByLabelText('Name of LineItems.Quantity')).toBeInTheDocument();
  });

  it('offers Allow multiple items on simple fields only, never on a table or its columns', async () => {
    await openWith();
    expect(screen.getByLabelText('PoNumbers allows multiple items')).toBeEnabled();
    expect(screen.getByLabelText('PoNumbers allows multiple items')).toBeChecked();
    expect(screen.getByLabelText('LineItems allows multiple items')).toBeDisabled();
    expect(screen.getByLabelText('LineItems.Amount allows multiple items')).toBeDisabled();
  });

  it('limits column types to simple fields', async () => {
    await openWith();
    const options = Array.from((screen.getByLabelText('Type of LineItems.Amount') as HTMLSelectElement).options).map((o) => o.value);
    expect(options).not.toContain('table');
    expect(options).not.toContain('object');
    expect(Array.from((screen.getByLabelText('Type of InvoiceNumber') as HTMLSelectElement).options).map((o) => o.value)).toEqual(expect.arrayContaining(['table', 'object']));
  });

  it('adds a column to a table from its row and saves it as a child with its own type', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add column to LineItems' }));
    const dialog = screen.getByRole('dialog', { name: 'Add column to LineItems dialog' });
    expect(within(dialog).queryByLabelText('Allow multiple items')).toBeNull();
    expect(Array.from((within(dialog).getByLabelText('Field Type') as HTMLSelectElement).options).map((o) => o.value)).not.toContain('table');
    fireEvent.change(within(dialog).getByLabelText('Field Name'), { target: { value: 'UnitPrice' } });
    expect((within(dialog).getByLabelText('Field Type') as HTMLSelectElement).value).toBe('string');
    fireEvent.change(within(dialog).getByLabelText('Field Type'), { target: { value: 'currency' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(screen.getByLabelText('Name of LineItems.UnitPrice')).toBeInTheDocument();
    const table = (await savedFields()).find((f) => f.name === 'LineItems')!;
    expect(table.children!.map((c) => c.name)).toEqual(['Description', 'Quantity', 'Amount', 'UnitPrice']);
    expect(table.children![3]).toMatchObject({ dataType: 'currency', displayOrder: 4 });
  });

  it('rejects a column name already used in the same table', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add column to LineItems' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'amount' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('alert')).toHaveTextContent('LineItems already has a field named amount.');
  });

  it('creates a new table with its starting columns from the Add Field dialog', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'ChargeItems' } });
    expect((screen.getByLabelText('Field Type') as HTMLSelectElement).value).toBe('table');
    expect(screen.queryByLabelText('Allow multiple items')).toBeNull();
    const columns = screen.getByRole('group', { name: 'Table columns' });
    expect(within(columns).getAllByLabelText(/^Column \d+ name$/).map((i) => (i as HTMLInputElement).value)).toEqual(['Description', 'Quantity', 'UnitPrice', 'Amount']);
    fireEvent.click(within(columns).getByRole('button', { name: 'Remove column 2' }));
    fireEvent.click(within(columns).getByRole('button', { name: 'Add column' }));
    fireEvent.change(within(columns).getByLabelText('Column 4 name'), { target: { value: 'TaxCode' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    const table = (await savedFields()).find((f) => f.name === 'ChargeItems')!;
    expect(table.dataType).toBe('table');
    expect(table.children!.map((c) => c.name)).toEqual(['Description', 'UnitPrice', 'Amount', 'TaxCode']);
  });

  it('saves Allow multiple items on a new simple field', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'ContainerNumber' } });
    fireEvent.click(screen.getByLabelText('Allow multiple items'));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByLabelText('ContainerNumber allows multiple items')).toBeChecked();
    expect((await savedFields()).find((f) => f.name === 'ContainerNumber')).toMatchObject({ multipleItems: true });
  });

  it('builds a repeating group that holds a table, like an ABBYY repeating group', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'Accounts' } });
    fireEvent.change(screen.getByLabelText('Field Type'), { target: { value: 'object' } });
    fireEvent.click(screen.getByLabelText('Allow multiple items'));
    fireEvent.change(screen.getByLabelText('Field 1 name'), { target: { value: 'AccountNumber' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add field to Accounts' }));
    const dialog = screen.getByRole('dialog', { name: 'Add field to Accounts dialog' });
    fireEvent.change(within(dialog).getByLabelText('Field Name'), { target: { value: 'Transactions' } });
    expect((within(dialog).getByLabelText('Field Type') as HTMLSelectElement).value).toBe('table');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(screen.getByLabelText('Name of Accounts.Transactions.Amount')).toBeInTheDocument();
    const group = (await savedFields()).find((f) => f.name === 'Accounts')!;
    expect(group).toMatchObject({ dataType: 'object', multipleItems: true });
    expect(group.children!.map((c) => [c.name, c.dataType])).toEqual([['AccountNumber', 'string'], ['Transactions', 'table']]);
    expect(group.children![1].children!.map((c) => c.name)).toEqual(['Date', 'Description', 'Amount', 'Balance']);
  });

  it('blocks saving a table without columns', async () => {
    await openWith(JSON.stringify({ fields: [{ name: 'LineItems', type: 'table' }] }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Table LineItems needs at least one column.');
    expect(server.callsTo('PUT', /schema$/)).toHaveLength(0);
  });

  it('asks before a type change removes columns, and keeps them when the person cancels', async () => {
    await openWith();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.change(screen.getByLabelText('Type of LineItems'), { target: { value: 'number' } });
    expect(confirm).toHaveBeenCalledWith('Changing LineItems to Number removes its 3 columns. Continue?');
    expect(screen.getByLabelText('Name of LineItems.Quantity')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Type of LineItems'), { target: { value: 'number' } });
    expect(screen.queryByLabelText('Name of LineItems.Quantity')).toBeNull();
  });

  it('turning a field into a table gives it a starting column', async () => {
    await openWith();
    fireEvent.change(screen.getByLabelText('Type of InvoiceNumber'), { target: { value: 'table' } });
    expect(screen.getByLabelText('Name of InvoiceNumber.Column1')).toBeInTheDocument();
  });

  it('moves a column within its table and saves the new display order', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Move LineItems.Amount up' }));
    expect(screen.getByRole('button', { name: 'Move LineItems.Description up' })).toBeDisabled();
    const table = (await savedFields()).find((f) => f.name === 'LineItems')!;
    expect(table.children!.map((c) => [c.name, c.displayOrder])).toEqual([['Description', 1], ['Amount', 2], ['Quantity', 3]]);
  });

  it('edits and deletes a column in place', async () => {
    await openWith();
    fireEvent.click(screen.getByLabelText('LineItems.Quantity required'));
    fireEvent.click(screen.getByLabelText('Delete LineItems.Description'));
    expect(screen.queryByLabelText('Name of LineItems.Description')).toBeNull();
    const table = (await savedFields()).find((f) => f.name === 'LineItems')!;
    expect(table.children!.map((c) => c.name)).toEqual(['Quantity', 'Amount']);
    expect(table.children![0]).toMatchObject({ required: true });
  });
});
