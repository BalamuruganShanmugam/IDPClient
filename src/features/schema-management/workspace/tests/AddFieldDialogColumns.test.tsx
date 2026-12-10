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
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';

const withStore = { wrapper: ({ children }: { children: React.ReactNode }) => <Provider store={configureStore({ reducer: { auth: authSlice } })}>{children}</Provider> };

type SavedField = { name: string; dataType?: string; displayOrder?: number; hints?: string[]; confidenceThreshold?: number; children?: SavedField[] };

const SCHEMA_WITH_TABLE = JSON.stringify({
  fields: [
    { name: 'InvoiceNumber', type: 'string', required: true },
    { name: 'PoNumbers', type: 'string' },
    { name: 'LineItems', type: 'table', children: [
      { name: 'Description', type: 'string', required: true },
      { name: 'Quantity', type: 'number' },
      { name: 'Amount', type: 'number', required: true },
    ] },
  ],
});

// Issue_1.docx: aliases and confidence per column, a dialog that fits the window, no aliases on a table, and form problems shown in the dialog.
describe('SchemaPackageEditor Add Field dialog columns', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => { server.restore(); vi.restoreAllMocks(); });

  async function openWith(json = SCHEMA_WITH_TABLE) {
    render(<SchemaPackageEditor packageId="invoice-processing" onClose={vi.fn()} />, withStore);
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

  function newTable(name = 'ChargeItems') {
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Field dialog' });
    fireEvent.change(within(dialog).getByLabelText('Field Name'), { target: { value: name } });
    fireEvent.change(within(dialog).getByLabelText('Field Type'), { target: { value: 'table' } });
    return dialog;
  }

  it('gives each new column its own aliases and confidence threshold, and saves them', async () => {
    await openWith();
    const dialog = newTable();
    fireEvent.change(within(dialog).getByLabelText('Column 1 name'), { target: { value: 'Item' } });
    fireEvent.change(within(dialog).getByLabelText('Column 1 confidence threshold'), { target: { value: '90' } });
    fireEvent.change(within(dialog).getByLabelText('Field alias for column 1'), { target: { value: 'Product' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add alias to column 1' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    const table = (await savedFields()).find((f) => f.name === 'ChargeItems')!;
    expect(table.children![0]).toMatchObject({ name: 'Item', hints: ['Product'], confidenceThreshold: 90 });
  });

  it('has no aliases or threshold for the table itself, in the dialog or in its row', async () => {
    await openWith();
    const dialog = newTable();
    expect(within(dialog).queryByLabelText('Field alias for new field')).toBeNull();
    expect(within(dialog).queryByLabelText('Confidence threshold')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Field alias for LineItems')).toBeNull();
    expect(screen.getByLabelText('No aliases for LineItems')).toBeInTheDocument();
    expect(screen.getByLabelText('Field alias for LineItems.Amount')).toBeInTheDocument();
  });

  it('keeps aliases and a threshold for a simple field', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Field dialog' });
    fireEvent.change(within(dialog).getByLabelText('Field Name'), { target: { value: 'Vendor' } });
    fireEvent.change(within(dialog).getByLabelText('Field Type'), { target: { value: 'string' } });
    fireEvent.change(within(dialog).getByLabelText('Confidence threshold'), { target: { value: '75' } });
    fireEvent.change(within(dialog).getByLabelText('Field alias for new field'), { target: { value: 'Supplier' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add alias to new field' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect((await savedFields()).find((f) => f.name === 'Vendor')).toMatchObject({ hints: ['Supplier'], confidenceThreshold: 75 });
  });

  it('scrolls many columns inside the dialog', async () => {
    await openWith();
    const dialog = newTable();
    for (let i = 0; i < 18; i++) fireEvent.click(within(dialog).getByRole('button', { name: 'Add column' }));
    const list = within(dialog).getByTestId('add-field-children');
    expect(list.style.overflowY).toBe('auto');
    expect(list.style.maxHeight).not.toBe('');
  });

  it('shows a form problem inside the dialog, not on the page behind it', async () => {
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Field dialog' });
    fireEvent.change(within(dialog).getByLabelText('Field Name'), { target: { value: 'table sasa' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Field Name must start with a letter or underscore');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    expect(within(screen.getByRole('dialog', { name: 'Add Field dialog' })).queryByRole('alert')).toBeNull();
  });
});
