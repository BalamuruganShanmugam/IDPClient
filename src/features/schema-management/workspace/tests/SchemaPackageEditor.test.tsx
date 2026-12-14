import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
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

const fileButton = (name: string) => within(screen.getByRole('navigation', { name: 'Package files' })).getByRole('button', { name });
import { SchemaPackageWorkspacePage } from '../../pages/SchemaPackageWorkspacePage';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { THRESHOLD_DEFAULT_LABEL } from '@/shared/metadata';

const withStore = { wrapper: ({ children }: { children: React.ReactNode }) => <Provider store={configureStore({ reducer: { auth: authSlice } })}>{children}</Provider> };

describe('SchemaPackageEditor', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  async function open(onClose = vi.fn(), id = 'invoice-processing') {
    render(<SchemaPackageEditor packageId={id} onClose={onClose} />, withStore);
    await screen.findByRole('region', { name: 'Schema editor' });
    await screen.findByRole('grid');
    return onClose;
  }

  it('shows header, file tree and schema grid layout', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Invoice Processing' })).toBeInTheDocument();
    expect(screen.getByText('Prebuilt')).toBeInTheDocument();
    expect(screen.queryByText('v1.0')).toBeNull();
    for (const name of ['← Schemas', 'Reset to default', 'Cancel', 'Save changes']) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    // The designer tab bar is removed; files are opened from the package file list.
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Fields and rules' })).toBeInTheDocument();
    // The package file tree shows the pack's files; internal manifest and validation files are not listed.
    const files = within(screen.getByRole('navigation', { name: 'Package files' }));
    expect(files.getByRole('button', { name: 'schema.json' })).toHaveAttribute('aria-current', 'true');
    expect(files.getByRole('button', { name: 'classifier.json' })).toBeInTheDocument();
    // Export mapping, tests and README are not edited in Administration; destinations carry their own field mapping.
    for (const name of ['mappings/destination.json', 'README.md', /^tests\//]) expect(files.queryByRole('button', { name })).toBeNull();
    expect(screen.getByRole('region', { name: 'Schema editor' }).textContent).not.toMatch(/manifest\.json|validation\.json|mapping\.json|packages\//);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Field Name', 'Display Name', 'Field Type', 'Required', 'Sensitive', 'Confidence %', 'Field Aliases', 'Actions']);
  });

  it('resets a built-in schema after confirmation and keeps Reset off for custom schemas', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset to default dialog' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reset to default' }));
    expect(await screen.findByText(/Schema reset to its default/)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog', { name: 'Reset to default dialog' })).toBeNull();
  });

  it('does not offer Reset for a custom schema', async () => {
    await open(vi.fn(), 'receipt-processing');
    expect(screen.getByRole('button', { name: 'Reset to default' })).toBeDisabled();
  });

  it('loads schema content from package details endpoint only', async () => {
    await open();
    expect(server.callsTo('GET', /\/invoice-processing$/)).toHaveLength(1);
    expect(server.callsTo('GET', /\/invoice-processing\/schema$/)).toHaveLength(0);
  });

  it('saves with If-Match header and reloads package details', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'Unique invoice reference' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/schema$/)).toHaveLength(1));
    const put = server.callsTo('PUT', /\/schema$/)[0];
    expect(put.headers['If-Match'] ?? put.headers['if-match']).toBe('"1"');
    expect((put.body as { fields: Array<{ hints?: string[] }> }).fields.some((field) => field.hints?.includes('Unique invoice reference'))).toBe(true);
    expect(await screen.findByRole('status')).toHaveTextContent('Fields saved.');
    // The saved message closes by itself after 3 seconds.
    await waitFor(() => expect(screen.queryByText(/Fields saved\./)).toBeNull(), { timeout: 4500 });
    expect(server.callsTo('GET', /\/invoice-processing$/)).toHaveLength(2);
  });

  it('asks to confirm removed fields, then saves with the confirmation header', async () => {
    await open();
    server.requireBreakingConfirmation('invoice-processing', ['Removed: InvoiceNumber']);
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'Mine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Confirm schema changes dialog' });
    expect(within(dialog).getByText('Removed: InvoiceNumber')).toBeInTheDocument();
    expect(server.callsTo('PUT', /\/schema$/)).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/schema$/)).toHaveLength(2));
    const second = server.callsTo('PUT', /\/schema$/)[1];
    expect(second.headers['X-Confirm-Breaking-Changes'] ?? second.headers['x-confirm-breaking-changes']).toBe('true');
    expect(await screen.findByRole('status')).toHaveTextContent('Fields saved.');
    expect(screen.queryByRole('alertdialog', { name: 'Confirm schema changes dialog' })).toBeNull();
  });

  it('shows what a field change does across the application, then saves and shows reprocessing', async () => {
    await open();
    server.previewSchemaChanges('invoice-processing', () => ({
      schemaName: 'Invoice Processing',
      changes: [{ kind: 'Renamed', path: 'invoiceNumber', newPath: 'invoiceNo', text: 'Renamed: invoiceNumber to invoiceNo' }],
      destinations: [{ id: 'd1', name: 'ERP API', type: 'RESTWebhook', enabled: true, notes: ['invoiceNumber renamed to invoiceNo; still sent as "invoiceNumber".'] }],
      documents: { underReview: 3, withSavedEdits: 1, openNow: 0 },
      reprocesses: true,
      rules: ["Rule 'total-check' now uses the new field name: invoiceNo != ''"],
    }), { destinations: 1, documents: 3 });
    server.setReprocessing([{ documentId: 'doc-1', fileName: 'inv-1.pdf', schemaName: 'Invoice Processing', status: 'Processing', stage: 'OCRProcessing', progress: 25, queuedAt: '2026-12-04T10:00:00Z' }]);
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'Mine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Schema change dialog' });
    expect(within(dialog).getByText('Renamed: invoiceNumber to invoiceNo')).toBeInTheDocument();
    expect(within(dialog).getByText('ERP API')).toBeInTheDocument();
    expect(within(dialog).getByRole('list', { name: 'Business rule changes' })).toHaveTextContent("Rule 'total-check' now uses the new field name");
    expect(within(dialog).getByText(/still sent as "invoiceNumber"/)).toBeInTheDocument();
    expect(within(dialog).getByText(/3 documents/)).toBeInTheDocument();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('1 review has saved edits that will be replaced.');
    // Fields keep a permanent id, so the server knows a rename from a removal: nothing to tick.
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    // Nothing is saved until the person confirms.
    expect(server.callsTo('PUT', /\/schema$/)).toHaveLength(0);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Save and apply' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/schema$/)).toHaveLength(1));
    const put = server.callsTo('PUT', /\/schema$/)[0];
    expect(put.query.getAll('notRenamed')).toEqual([]);
    expect(put.headers['X-Confirm-Breaking-Changes'] ?? put.headers['x-confirm-breaking-changes']).toBe('true');
    expect(await screen.findByText(/1 destination updated; 3 documents are being processed again\./)).toBeInTheDocument();
    expect(await screen.findByText(/Reprocessing 3 documents/)).toBeInTheDocument();
    expect(screen.getByText(/inv-1\.pdf/)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog', { name: 'Schema change dialog' })).toBeNull();
  });

  it('keeps each field\'s permanent id when the field is renamed, so the server sees a rename', async () => {
    await open();
    server.previewSchemaChanges('invoice-processing', () => ({
      schemaName: 'Invoice Processing', changes: [{ kind: 'Renamed', path: 'invoiceNumber', newPath: 'invoiceNo', text: 'Renamed: invoiceNumber to invoiceNo' }],
      destinations: [], documents: { underReview: 0, withSavedEdits: 0, openNow: 0 }, reprocesses: false, rules: [],
    }));
    fireEvent.change(screen.getByLabelText('Name of invoiceNumber'), { target: { value: 'invoiceNo' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    const preview = server.callsTo('POST', /\/schema\/impact$/).at(-1)!;
    const fields = (preview.body as { fields: Array<{ id?: string; name: string }> }).fields;
    expect(fields[0]).toMatchObject({ id: 'invoice-processing-f0', name: 'invoiceNo' });
    expect(new Set(fields.map((f) => f.id)).size).toBe(fields.length);
  });

  it('asks before saving an alias change too, because documents under review are processed again', async () => {
    await open();
    server.previewSchemaChanges('invoice-processing', () => ({
      schemaName: 'Invoice Processing',
      changes: [{ kind: 'SettingsChanged', path: 'invoiceNumber', detail: 'aliases', text: 'Settings changed: invoiceNumber (aliases)' }],
      destinations: [],
      documents: { underReview: 2, withSavedEdits: 0, openNow: 0 },
      reprocesses: true,
    }), { destinations: 0, documents: 2 });
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'Inv No' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Schema change dialog' });
    expect(within(dialog).getByRole('list', { name: 'Schema changes' })).toHaveTextContent('Settings changed: invoiceNumber (aliases)');
    expect(within(dialog).getByText(/2 documents/)).toBeInTheDocument();
    expect(within(dialog).getByText('No destination field mapping needs to change.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save and apply' }));
    expect(await screen.findByText(/2 documents are being processed again\./)).toBeInTheDocument();
  });

  it('keeps the edit and sends nothing more when the confirmation is cancelled', async () => {
    await open();
    server.requireBreakingConfirmation('invoice-processing', ['Type changed: Total (String to Number)']);
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'Mine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Confirm schema changes dialog' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog', { name: 'Confirm schema changes dialog' })).toBeNull();
    expect(server.callsTo('PUT', /\/schema$/)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  });

  it('never shows the field-in-use dialog: a server refusal is a plain error message', async () => {
    await open();
    server.rejectFieldInUse('invoice-processing', ["Rule 'r1' expression is invalid: Unexpected ')'."]);
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'Mine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Rule 'r1' expression is invalid");
    expect(screen.queryByRole('alertdialog', { name: 'Field in use dialog' })).toBeNull();
  });

  it('adds several keywords, ignores blanks and repeats, and removes one', async () => {
    await open();
    const keyword = (text: string) => {
      fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: text } });
      fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    };
    keyword('Invoice No');
    keyword('  ');
    keyword('invoice no');
    keyword('Inv #');
    const list = within(screen.getByLabelText('Field Aliases for invoiceNumber'));
    expect(list.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Invoice No×', 'Inv #×']);
    expect(screen.getByLabelText('Field alias for invoiceNumber')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Remove alias Invoice No from invoiceNumber' }));
    expect(list.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Inv #×']);
  });

  it('reports a stale version (412) and keeps the edit', async () => {
    await open();
    server.bumpVersion('invoice-processing');
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'Mine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('was changed by someone else');
    expect(within(screen.getByLabelText('Field Aliases for invoiceNumber')).getByText('Mine')).toBeInTheDocument();
  });

  it('supports adding and deleting schema fields', async () => {
    await open();
    const rowsBefore = screen.getAllByRole('row').length;
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'invoiceTotal' } });
    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Invoice Total' } });
    fireEvent.change(screen.getByLabelText('Field Type'), { target: { value: 'number' } });
    fireEvent.click(screen.getByLabelText('Required'));
    fireEvent.change(screen.getByLabelText('Field alias for new field'), { target: { value: 'Total' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to new field' }));
    expect(within(screen.getByLabelText('Field Aliases for new field')).getByText('Total')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getAllByRole('row').length).toBe(rowsBefore + 1);
    fireEvent.click(screen.getByLabelText('Delete invoiceTotal'));
    expect(screen.getAllByRole('row').length).toBe(rowsBefore);
  });

  it('infers the type and display name for a new field, and lets the user override the type', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'TransactionDate' } });
    expect((screen.getByLabelText('Field Type') as HTMLSelectElement).value).toBe('date');
    fireEvent.change(screen.getByLabelText('Field Type'), { target: { value: 'string' } });
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'OpeningBalance' } });
    expect((screen.getByLabelText('Field Type') as HTMLSelectElement).value).toBe('string');
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect((screen.getByLabelText('Display Name of OpeningBalance') as HTMLInputElement).value).toBe('Opening Balance');
  });

  it('fills an empty Display Name from the field name, keeps custom ones, and has no pattern control', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.change(screen.getByLabelText('JSON editor'), { target: { value: '{"fields":[{"name":"StatementPeriod","type":"string"},{"name":"AccountName","displayName":"Holder","type":"string","pattern":"^x$"}]}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Visual' }));
    expect((screen.getByLabelText('Display Name of StatementPeriod') as HTMLInputElement).value).toBe('Statement Period');
    expect((screen.getByLabelText('Display Name of AccountName') as HTMLInputElement).value).toBe('Holder');
    expect(screen.queryByLabelText('Pattern for AccountName')).toBeNull();
  });

  it('shows empty state and add field action for schemas without fields', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.change(screen.getByLabelText('JSON editor'), { target: { value: '{"fields":[]}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Visual' }));
    expect(screen.getByText('No Fields Configured')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Field' })).toBeInTheDocument();
  });

  it('blocks unsupported field names before save', async () => {
    await open();
    fireEvent.change(screen.getAllByLabelText(/^Name of /)[0], { target: { value: 'bad field' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Field names must start with a letter or underscore');
    expect(server.callsTo('PUT', /schema$/)).toHaveLength(0);
  });

  it('switches to JSON and blocks invalid JSON on save', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.change(screen.getByLabelText('JSON editor'), { target: { value: '{ not json' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The JSON is not valid');
    expect(server.callsTo('PUT', /schema$/)).toHaveLength(0);
  });

  describe('switching files', () => {
    // Switching files with unsaved edits asks to discard them (window.confirm); jsdom has none, so each test chooses.
    let confirmSpy: MockInstance<typeof window.confirm>;
    beforeEach(() => { confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true); });
    afterEach(() => confirmSpy.mockRestore());

    it('asks before leaving the Schema file with unsaved edits, and keeps them when the user declines', async () => {
      await open();
      fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
      confirmSpy.mockReturnValueOnce(false);
      fireEvent.click(fileButton('classifier.json'));
      expect(confirmSpy).toHaveBeenCalledWith('You have unsaved changes. Discard them and open another tab?');
      expect(within(screen.getByLabelText('Field Aliases for invoiceNumber')).getByText('edited')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Minimum Match Score' })).toBeNull();
    });
  });

  it('saves the Sensitive flag only on fields marked Sensitive', async () => {
    await open();
    expect(screen.getByLabelText('invoiceNumber sensitive')).not.toBeChecked();
    fireEvent.click(screen.getByLabelText('invoiceNumber sensitive'));
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'accountNumber' } });
    fireEvent.click(screen.getByLabelText('Sensitive'));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/schema$/)).toHaveLength(1));
    const saved = server.callsTo('PUT', /\/schema$/)[0].body as { fields: Array<{ name: string; sensitive?: boolean }> };
    expect(saved.fields.filter((f) => f.sensitive === true).map((f) => f.name)).toEqual(['invoiceNumber', 'accountNumber']);
    // Unmarked fields carry no flag at all, so nothing else shows as changed.
    expect(saved.fields.filter((f) => 'sensitive' in f).map((f) => f.name)).toEqual(['invoiceNumber', 'accountNumber']);
  });

  it('offers no Sensitive flag for a table; its columns are marked instead', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Type'), { target: { value: 'table' } });
    expect(screen.queryByLabelText('Sensitive')).toBeNull();
  });

  it('saves a per-field confidence threshold (50–100%)', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('invoiceNumber confidence threshold'), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/schema$/)).toHaveLength(1));
    const saved = server.callsTo('PUT', /\/schema$/)[0].body as { fields: Array<{ confidenceThreshold?: number }> };
    expect(saved.fields[0].confidenceThreshold).toBe(80);
  });

  it('never adds a confidence threshold the user did not set, so the change popup does not report one', async () => {
    await open();
    expect(screen.getByLabelText('invoiceNumber confidence threshold')).toHaveValue(null);
    expect(screen.getByLabelText('invoiceNumber confidence threshold')).toHaveAttribute('placeholder', THRESHOLD_DEFAULT_LABEL);
    // Type a threshold, clear it again, and save: no field gains a threshold.
    fireEvent.change(screen.getByLabelText('invoiceNumber confidence threshold'), { target: { value: '80' } });
    fireEvent.change(screen.getByLabelText('invoiceNumber confidence threshold'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/schema$/)).toHaveLength(1));
    const saved = server.callsTo('PUT', /\/schema$/)[0].body as { fields: Array<{ confidenceThreshold?: number; children?: Array<{ confidenceThreshold?: number }> }> };
    const all = saved.fields.flatMap((f) => [f, ...(f.children ?? [])]);
    expect(all.every((f) => f.confidenceThreshold === undefined)).toBe(true);
  });

  describe('classifier tab', () => {
    async function openClassifier() {
      const onClose = await open();
      fireEvent.click(fileButton('classifier.json'));
      await screen.findByRole('region', { name: 'Minimum Match Score' });
      return onClose;
    }

    it('saves Never send documents of this type to AI, off by default', async () => {
      await openClassifier();
      const box = screen.getByRole('checkbox', { name: 'Never send documents of this type to AI' });
      expect(box).not.toBeChecked();
      fireEvent.click(box);
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/classifier$/)).toHaveLength(1));
      expect(server.callsTo('PUT', /\/classifier$/)[0].body).toMatchObject({ neverSendToAi: true });
    });

    it('defaults to the required schema fields and 70% minimum score', async () => {
      await openClassifier();
      const table = screen.getByRole('table', { name: 'Classification fields' });
      expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Field Name', 'Use For Classification']);
      // invoice-processing: invoiceNumber and invoiceDate are required, the other eight are not.
      expect(screen.getByLabelText('Use invoiceNumber for classification')).toBeChecked();
      expect(screen.getByLabelText('Use dueDate for classification')).not.toBeChecked();
      expect(screen.queryByLabelText('Weight for invoiceNumber')).not.toBeInTheDocument();
    });

    it('enables a field, tracks dirty state and saves the classifier artifact', async () => {
      await openClassifier();
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
      fireEvent.click(screen.getByLabelText('Use dueDate for classification'));
      expect(screen.getByLabelText('Weight for dueDate')).toBeDisabled();
      expect(screen.getByRole('slider', { name: 'Minimum Match Score' })).toHaveValue('70');
    });

    it('enables a field, sets the score, tracks dirty state and saves the classifier artifact', async () => {
      await openClassifier();
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
      fireEvent.click(screen.getByLabelText('Use dueDate for classification'));
      fireEvent.change(screen.getByRole('slider', { name: 'Minimum Match Score' }), { target: { value: '85' } });
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/classifier$/)).toHaveLength(1));
      const put = server.callsTo('PUT', /\/classifier$/)[0];
      expect(put.headers['If-Match'] ?? put.headers['if-match']).toBe('"1"');
      const body = put.body as { classificationFields: Array<{ fieldName: string; enabled: boolean; weight: string }> };
      expect(body).toMatchObject({ minimumMatchScore: 85 });
      expect(body.classificationFields).toHaveLength(10);
      expect(body.classificationFields).toContainEqual({ fieldName: 'dueDate', enabled: true });
      expect(body.classificationFields).toContainEqual({ fieldName: 'invoiceNumber', enabled: true });
      expect(await screen.findByRole('status')).toHaveTextContent('Classification saved.');
    });

    it('keeps the field-based settings and adds advanced rules (keywords) saved with the classifier', async () => {
      await openClassifier();
      expect(screen.getByRole('table', { name: 'Classification fields' })).toBeInTheDocument();
      const advanced = within(screen.getByRole('region', { name: 'Advanced Rules' }));
      for (const keyword of ['receipt', 'thank you', 'cash', 'subtotal']) {
        fireEvent.change(advanced.getByLabelText('New keyword'), { target: { value: keyword } });
        fireEvent.click(advanced.getByRole('button', { name: 'Add' }));
      }
      fireEvent.click(advanced.getByRole('button', { name: 'Remove cash' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/classifier$/)).toHaveLength(1));
      const body = server.callsTo('PUT', /classifier$/)[0].body as Record<string, unknown>;
      expect(body).toMatchObject({
        keywords: [{ term: 'receipt' }, { term: 'thank you' }, { term: 'subtotal' }],
        minimumMatchScore: 70,
      });
      expect((body.classificationFields as unknown[]).length).toBe(10);
    });
    
    it('requires at least one enabled field and blocks Save with a message', async () => {
      await openClassifier();
      fireEvent.click(screen.getByLabelText('Use invoiceNumber for classification'));
      fireEvent.click(screen.getByLabelText('Use invoiceDate for classification'));
      expect(screen.getAllByText('At least one field must be enabled for document classification.').length).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      expect(await screen.findByText(/Fix the classifier settings before saving\./)).toBeInTheDocument();
      expect(server.callsTo('PUT', /classifier$/)).toHaveLength(0);
    });

    it('asks before discarding unsaved classifier changes', async () => {
      const onClose = await openClassifier();
      fireEvent.click(screen.getByLabelText('Use dueDate for classification'));
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.getByRole('alertdialog', { name: 'Discard changes dialog' })).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('shows the server message on failure and keeps the edits', async () => {
      await openClassifier();
      fireEvent.click(screen.getByLabelText('Use dueDate for classification'));
      server.failNext('PUT', /classifier$/, 400, 'Classifier is not allowed.');
      fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Classifier is not allowed.');
      expect(screen.getByLabelText('Use dueDate for classification')).toBeChecked();
    });
  });

  it('asks before discarding unsaved changes on Cancel', async () => {
    const onClose = await open();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('Field alias for invoiceNumber'), { target: { value: 'edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add alias to invoiceNumber' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('alertdialog', { name: 'Discard changes dialog' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('shows a clear error when the package cannot be loaded', async () => {
    render(<SchemaPackageEditor packageId="missing" onClose={vi.fn()} />, withStore);
    expect(await screen.findByRole('alert')).toHaveTextContent('Package not found.');
  });

  it('opens from a direct link without any other page chrome', async () => {
    render(<MemoryRouter initialEntries={['/admin/schemas/invoice-processing']}><Routes><Route path="/admin/schemas/:packageId" element={<SchemaPackageWorkspacePage />} /><Route path="/admin/schemas" element={<p>catalog</p>} /></Routes></MemoryRouter>, withStore);
    expect(await screen.findByRole('region', { name: 'Schema editor' })).toBeInTheDocument();
    await screen.findByRole('grid');
    fireEvent.click(screen.getByRole('button', { name: '← Schemas' }));
    expect(await screen.findByText('catalog')).toBeInTheDocument();
  });

  describe('package files (Schema.md)', () => {

    it('lists only the pack files: no General or Validation entry and no tab bar', async () => {
      await open();
      const files = within(screen.getByRole('navigation', { name: 'Package files' }));
      expect(files.getAllByRole('button').map((b) => b.textContent)).toEqual(['schema.json', 'classifier.json']);
      for (const name of ['General', 'Validation']) expect(files.queryByRole('button', { name })).toBeNull();
      expect(screen.queryByRole('tablist')).toBeNull();
    });

    it('has no Workflow, Testing or Versions entry', async () => {
      await open();
      for (const name of ['Workflow', 'Testing', 'Versions']) expect(within(screen.getByRole('navigation', { name: 'Package files' })).queryByRole('button', { name })).toBeNull();
    });
  });
});

describe('SchemaPackageEditor rules section', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  async function openJson(json: string) {
    render(<SchemaPackageEditor packageId="invoice-processing" onClose={vi.fn()} />, withStore);
    await screen.findByRole('grid');
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.change(screen.getByLabelText('JSON editor'), { target: { value: json } });
    fireEvent.click(screen.getByRole('button', { name: 'Visual' }));
  }

  it('lists rules from the schema payload with their ID, expression and reviewer message', async () => {
    await openJson('{"fields":[{"name":"a","type":"string"}],"rules":[{"id":"total-check","expression":"net + tax == total","reviewerMessage":"Totals differ"}]}');
    expect(screen.getByRole('heading', { name: 'Rules (1)' })).toBeInTheDocument();
    const grid = screen.getByRole('grid', { name: 'Rules grid' });
    expect(within(grid).getByLabelText('Rule ID 1')).toHaveValue('total-check');
    expect(within(grid).getByLabelText('Expression 1')).toHaveValue('net + tax == total');
    expect(within(grid).getByLabelText('Reviewer message 1')).toHaveValue('Totals differ');
  });

  it('shows an empty state with an Add rule action when the payload has no rules', async () => {
    await openJson('{"fields":[{"name":"a","type":"string"}]}');
    const empty = screen.getByRole('region', { name: 'Rules empty state' });
    expect(within(empty).getByText('No Rules Defined')).toBeInTheDocument();
    expect(within(empty).getByRole('button', { name: 'Add rule' })).toBeInTheDocument();
  });

  it('adds, edits and deletes rules, and saves the new rule with the schema', async () => {
    await openJson('{"fields":[{"name":"a","type":"string"}]}');
    fireEvent.click(screen.getByRole('region', { name: 'Rules empty state' }).querySelector('button') as HTMLButtonElement);
    fireEvent.change(screen.getByLabelText('Rule ID 1'), { target: { value: 'net-tax-total' } });
    fireEvent.change(screen.getByLabelText('Expression 1'), { target: { value: 'netAmount + taxAmount == totalAmount' } });
    fireEvent.change(screen.getByLabelText('Reviewer message 1'), { target: { value: 'Net plus tax does not equal total' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));
    fireEvent.change(screen.getByLabelText('Rule ID 2'), { target: { value: 'due-after-date' } });
    fireEvent.change(screen.getByLabelText('Expression 2'), { target: { value: 'dueDate >= invoiceDate' } });
    fireEvent.change(screen.getByLabelText('Reviewer message 2'), { target: { value: 'Due date is before invoice date' } });
    expect(screen.getByRole('heading', { name: 'Rules (2)' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Delete rule net-tax-total'));
    expect(screen.getByRole('heading', { name: 'Rules (1)' })).toBeInTheDocument();
    expect(screen.getByLabelText('Rule ID 1')).toHaveValue('due-after-date');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/schema$/)).toHaveLength(1));
    const body = server.callsTo('PUT', /\/schema$/)[0].body as { rules: Array<Record<string, unknown>> };
    expect(body.rules).toEqual([expect.objectContaining({ id: 'due-after-date', expression: 'dueDate >= invoiceDate', reviewerMessage: 'Due date is before invoice date' })]);
  });

  it('blocks saving a rule without an ID or expression, and keeps the edit', async () => {
    await openJson('{"fields":[{"name":"a","type":"string"}]}');
    fireEvent.click(screen.getByRole('region', { name: 'Rules empty state' }).querySelector('button') as HTMLButtonElement);
    fireEvent.change(screen.getByLabelText('Expression 1'), { target: { value: 'a > 0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Every rule needs an ID and an expression.');
    expect(server.callsTo('PUT', /schema$/)).toHaveLength(0);
    expect(screen.getByLabelText('Expression 1')).toHaveValue('a > 0');
  });

  it('blocks saving duplicate rule IDs', async () => {
    await openJson('{"fields":[{"name":"a","type":"string"}],"rules":[{"id":"r1","expression":"a > 0","reviewerMessage":"x"},{"id":"r1","expression":"a < 9","reviewerMessage":"y"}]}');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Rule IDs must be unique.');
    expect(server.callsTo('PUT', /schema$/)).toHaveLength(0);
  });
});
