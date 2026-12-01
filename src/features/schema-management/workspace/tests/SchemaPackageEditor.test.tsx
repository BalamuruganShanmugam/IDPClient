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
import { SchemaPackageWorkspacePage } from '../../pages/SchemaPackageWorkspacePage';

describe('SchemaPackageEditor', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  async function open(onClose = vi.fn(), id = 'invoice-processing') {
    render(<SchemaPackageEditor packageId={id} onClose={onClose} />);
    await screen.findByRole('region', { name: 'Schema editor' });
    await screen.findByRole('grid');
    return onClose;
  }

  it('shows header, file tree and schema grid layout', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Invoice Processing' })).toBeInTheDocument();
    expect(screen.getByText('Prebuilt')).toBeInTheDocument();
    expect(screen.getByText('packages/')).toBeInTheDocument();
    expect(screen.getByText('invoice-processing/')).toBeInTheDocument();
    expect(screen.getByText('v1.0')).toBeInTheDocument();
    for (const name of ['← Schemas', 'Reset to default', 'Cancel', 'Save changes']) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    const tree = screen.getByRole('navigation', { name: 'Package files' });
    for (const file of ['Schema', 'Classifier', 'Validation', 'Export Mapping']) expect(within(tree).getByRole('button', { name: file })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fields and rules' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Field Name', 'Display Name', 'Field Type', 'Multiple Items', 'Required', 'Description', 'Actions']);
  });

  it('loads schema content from package details endpoint only', async () => {
    await open();
    expect(server.callsTo('GET', /\/invoice-processing$/)).toHaveLength(1);
    expect(server.callsTo('GET', /\/invoice-processing\/schema$/)).toHaveLength(0);
  });

  it('saves with If-Match header and reloads package details', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Description for invoiceNumber'), { target: { value: 'Unique invoice reference' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/schema$/)).toHaveLength(1));
    const put = server.callsTo('PUT', /\/schema$/)[0];
    expect(put.headers['If-Match'] ?? put.headers['if-match']).toBe('"1"');
    expect((put.body as { fields: Array<{ hints?: string[] }> }).fields.some((field) => field.hints?.[0] === 'Unique invoice reference')).toBe(true);
    expect(await screen.findByRole('status')).toHaveTextContent('schema.json saved. Package version is now 1.0.1.');
    expect(server.callsTo('GET', /\/invoice-processing$/)).toHaveLength(2);
  });

  it('reports a stale version (412) and keeps the edit', async () => {
    await open();
    server.bumpVersion('invoice-processing');
    fireEvent.change(screen.getByLabelText('Description for invoiceNumber'), { target: { value: 'Mine' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('was changed by someone else');
    expect((screen.getByLabelText('Description for invoiceNumber') as HTMLInputElement).value).toBe('Mine');
  });

  it('supports adding and deleting schema fields', async () => {
    await open();
    const rowsBefore = screen.getAllByRole('row').length;
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    fireEvent.change(screen.getByLabelText('Field Name'), { target: { value: 'invoiceTotal' } });
    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Invoice Total' } });
    fireEvent.change(screen.getByLabelText('Field Type'), { target: { value: 'currency' } });
    fireEvent.click(screen.getByLabelText('Required'));
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Total invoice amount' } });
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

  describe('validation tab', () => {
    // Switching files with unsaved edits asks to discard them (window.confirm); jsdom has none, so each test chooses.
    let confirmSpy: MockInstance<typeof window.confirm>;
    beforeEach(() => { confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true); });
    afterEach(() => confirmSpy.mockRestore());

    async function openValidation() {
      const onClose = await open();
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Package files' })).getByRole('button', { name: 'Validation' }));
      await screen.findByRole('region', { name: 'Validation empty state' });
      return onClose;
    }

    it('shows the empty state with a Validate Package action', async () => {
      await openValidation();
      expect(screen.getByText('Run package validation to verify schema, classifier, mappings and package readiness.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Validate Package' })).toBeEnabled();
      expect(server.callsTo('POST', /\/validate$/)).toHaveLength(0);
    });

    it('posts to the validate endpoint and shows summary, errors and warnings', async () => {
      server.setValidateResponse({ isValid: false, errors: ['Duplicate field invoiceNumber'], warnings: ['Only one test asset uploaded'] });
      await openValidation();
      fireEvent.click(screen.getByRole('button', { name: 'Validate Package' }));
      const summary = await screen.findByRole('status', { name: 'Validation summary' });
      expect(summary).toHaveTextContent('Validation completed.');
      expect(summary).toHaveTextContent('Errors: 1');
      expect(summary).toHaveTextContent('Warnings: 1');
      expect(within(screen.getByRole('region', { name: 'Validation errors' })).getByText('Duplicate field invoiceNumber')).toBeInTheDocument();
      expect(within(screen.getByRole('region', { name: 'Validation warnings' })).getByText('Only one test asset uploaded')).toBeInTheDocument();
      expect(server.callsTo('POST', /\/invoice-processing\/validate$/)).toHaveLength(1);
    });

    it('shows a passing result and keeps warnings from blocking save', async () => {
      server.setValidateResponse({ isValid: true, errors: [], warnings: ['No test assets uploaded.'] });
      await openValidation();
      // An unsaved edit on the validation file itself: validation runs on the saved package and says so.
      fireEvent.click(screen.getByLabelText('Highlight failed fields in Review screen'));
      expect(await screen.findByText(/Your unsaved changes are not included/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Validate Package' }));
      expect(await screen.findByText('The package passed validation.')).toBeInTheDocument();
      expect(screen.getByText('No test assets uploaded.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    });

    it('asks before leaving the Schema file with unsaved edits, and keeps them when the user declines', async () => {
      await open();
      fireEvent.change(screen.getByLabelText('Description for invoiceNumber'), { target: { value: 'edited' } });
      confirmSpy.mockReturnValueOnce(false);
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Package files' })).getByRole('button', { name: 'Validation' }));
      expect(confirmSpy).toHaveBeenCalledWith('You have unsaved changes. Discard them and open another file?');
      expect(screen.getByLabelText('Description for invoiceNumber')).toHaveValue('edited');
      expect(screen.queryByRole('region', { name: 'Validation empty state' })).toBeNull();
    });

    it('shows the unavailable state when the endpoint is missing and allows trying again', async () => {
      await openValidation();
      fireEvent.click(screen.getByRole('button', { name: 'Validate Package' }));
      const unavailable = await screen.findByRole('status', { name: 'Validation unavailable' });
      expect(unavailable).toHaveTextContent('Validation is not available for this package yet.');
      expect(unavailable).toHaveTextContent('Package validation APIs are not currently configured.');
      expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    });

    it('shows the unavailable state for 405 and 501 as well', async () => {
      for (const status of [405, 501]) {
        server.failNext('POST', /\/validate$/, status, 'nope');
        const view = render(<SchemaPackageEditor packageId="invoice-processing" onClose={vi.fn()} />);
        await screen.findByRole('grid');
        fireEvent.click(within(screen.getByRole('navigation', { name: 'Package files' })).getByRole('button', { name: 'Validation' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Validate Package' }));
        expect(await screen.findByRole('status', { name: 'Validation unavailable' })).toBeInTheDocument();
        view.unmount();
      }
    });

    it('shows a retryable error for server failures and keeps the editor state', async () => {
      server.failNext('POST', /\/validate$/, 500, 'The validator crashed.');
      await openValidation();
      fireEvent.click(screen.getByLabelText('Block Export when validation fails'));
      fireEvent.click(screen.getByRole('button', { name: 'Validate Package' }));
      const failed = await screen.findByRole('alert', { name: 'Validation failed' });
      expect(failed).toHaveTextContent('The validator crashed.');
      // The failed run leaves the unsaved review-settings edit alone.
      expect(screen.getByLabelText('Block Export when validation fails')).not.toBeChecked();
      server.setValidateResponse({ isValid: true, errors: [], warnings: [] });
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(await screen.findByText('The package passed validation.')).toBeInTheDocument();
      expect(screen.getByLabelText('Block Export when validation fails')).not.toBeChecked();
    });

    it('shows an in-progress state without blocking the rest of the designer', async () => {
      await open();
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Package files' })).getByRole('button', { name: 'Validation' }));
      await screen.findByRole('region', { name: 'Validation empty state' });
      let release: (response: Response) => void = () => undefined;
      const previous = globalThis.fetch;
      globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).endsWith('/validate')) return new Promise<Response>((resolve) => { release = resolve; });
        return previous(input, init);
      }) as typeof fetch;
      fireEvent.click(screen.getByRole('button', { name: 'Validate Package' }));
      expect(await screen.findByText('Validation in progress...')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
      expect(within(screen.getByRole('navigation', { name: 'Package files' })).getByRole('button', { name: 'Schema' })).toBeEnabled();
      release(new Response(JSON.stringify({ isValid: true, errors: [], warnings: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      expect(await screen.findByText('The package passed validation.')).toBeInTheDocument();
      globalThis.fetch = previous;
    });

    it('does not add a validation file to the save flow', async () => {
      await openValidation();
      expect(server.callsTo('PUT', /validation/)).toHaveLength(0);
      expect(server.callsTo('GET', /validation/)).toHaveLength(0);
    });
  });

  describe('export mapping tab', () => {
    const nav = () => within(screen.getByRole('navigation', { name: 'Package files' }));
    async function openMapping() {
      const onClose = await open();
      fireEvent.click(nav().getByRole('button', { name: 'Export Mapping' }));
      await screen.findByRole('region', { name: 'Field Mapping' });
      return onClose;
    }
    const grid = () => screen.getByRole('grid', { name: 'Export field mapping' });
    const endpoint = () => screen.getByLabelText('Endpoint URL') as HTMLInputElement;

    it('shows the fixed destination, API configuration and one mapping row per schema field', async () => {
      await openMapping();
      const destination = screen.getByRole('combobox', { name: 'Destination Type' });
      expect(destination).toHaveValue('CustomApi');
      expect(destination).toBeDisabled();
      expect(screen.getByLabelText('HTTP Method')).toHaveValue('POST');
      expect(screen.getByLabelText('Authentication')).toBeDisabled();
      expect(within(grid()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Schema Field', 'API Property Name', 'Transform', 'Required', 'Default Value']);
      // invoice-processing has 10 schema fields; each gets a row defaulting to its own name, transform None.
      expect(within(grid()).getAllByRole('row')).toHaveLength(11);
      expect(screen.getByLabelText('API Property Name for invoiceNumber')).toHaveValue('invoiceNumber');
      expect(screen.getByLabelText('Transform for invoiceNumber')).toHaveValue('None');
      expect(screen.getByLabelText('Required for invoiceNumber')).toBeChecked();
      expect(screen.getByLabelText('Required for dueDate')).not.toBeChecked();
    });

    it('requires an endpoint, keeps Save disabled until something changes, and summarises the configuration', async () => {
      await openMapping();
      expect(screen.getByRole('alert')).toHaveTextContent('API Endpoint URL is required.');
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
      const summary = screen.getByRole('region', { name: 'Export Summary' });
      expect(summary).toHaveTextContent('Total Schema Fields : 10');
      expect(summary).toHaveTextContent('Mapped Fields : 10');
      expect(summary).toHaveTextContent('Required Fields : 2');
      expect(summary).toHaveTextContent('Configured Endpoint : No');
      fireEvent.change(endpoint(), { target: { value: 'https://api.example.com/documents' } });
      expect(summary).toHaveTextContent('Configured Endpoint : Yes');
      expect(screen.queryByText('API Endpoint URL is required.')).toBeNull();
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    });

    it('edits endpoint, property name, transform, required and default, then saves with If-Match and reloads', async () => {
      await openMapping();
      fireEvent.change(endpoint(), { target: { value: 'https://api.example.com/documents' } });
      fireEvent.change(screen.getByLabelText('API Property Name for invoiceNumber'), { target: { value: 'DocumentNumber' } });
      fireEvent.change(screen.getByLabelText('Transform for invoiceNumber'), { target: { value: 'Trim' } });
      fireEvent.click(screen.getByLabelText('Required for dueDate'));
      fireEvent.change(screen.getByLabelText('Default Value for currency'), { target: { value: 'USD' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/mapping$/)).toHaveLength(1));
      const put = server.callsTo('PUT', /\/mapping$/)[0];
      expect(put.headers['If-Match'] ?? put.headers['if-match']).toBe('"1"');
      const body = put.body as { destinationType: string; apiConfiguration: unknown; mappings: Array<Record<string, unknown>> };
      expect(body).toMatchObject({ destinationType: 'CustomApi', apiConfiguration: { endpointUrl: 'https://api.example.com/documents', httpMethod: 'POST' } });
      // The client sends the server's transform names (Trim -> trim, None -> none); see schemaContractTranslator.
      expect(body.mappings).toHaveLength(10);
      expect(body.mappings).toContainEqual({ schemaFieldName: 'invoiceNumber', apiFieldName: 'DocumentNumber', transform: 'trim', required: true });
      expect(body.mappings).toContainEqual({ schemaFieldName: 'dueDate', apiFieldName: 'dueDate', transform: 'none', required: true });
      expect(body.mappings).toContainEqual({ schemaFieldName: 'currency', apiFieldName: 'currency', transform: 'none', required: false, defaultValue: 'USD' });
      expect(await screen.findByRole('status')).toHaveTextContent('mappings saved. Package version is now');
      expect(server.callsTo('GET', /\/invoice-processing$/).length).toBeGreaterThanOrEqual(2);
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    });

    it('previews the payload from the API property names', async () => {
      await openMapping();
      fireEvent.change(screen.getByLabelText('API Property Name for invoiceNumber'), { target: { value: 'DocumentNumber' } });
      const preview = JSON.parse(screen.getByLabelText('Sample payload').textContent ?? '{}');
      expect(preview.DocumentNumber).toBe('{{invoiceNumber}}');
      expect(preview.invoiceNumber).toBeUndefined();
    });

    it('rejects a non-http(s) endpoint and blocks Save', async () => {
      await openMapping();
      fireEvent.change(endpoint(), { target: { value: 'ftp://files.example.com' } });
      expect(screen.getByRole('alert')).toHaveTextContent('API Endpoint URL must be a valid http(s) URL.');
      expect(endpoint()).toHaveAttribute('aria-invalid', 'true');
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      expect(await screen.findByText(/Fix the export mapping before saving\./)).toBeInTheDocument();
      expect(server.callsTo('PUT', /mapping$/)).toHaveLength(0);
    });

    it('flags a duplicate API property name on the row and blocks Save', async () => {
      await openMapping();
      fireEvent.change(endpoint(), { target: { value: 'https://api.example.com/documents' } });
      fireEvent.change(screen.getByLabelText('API Property Name for invoiceDate'), { target: { value: 'invoiceNumber' } });
      expect(screen.getByLabelText('API Property Name for invoiceDate')).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText('API Property Name must be unique.')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      expect(await screen.findByText(/invoiceDate: API Property Name must be unique\./)).toBeInTheDocument();
      expect(server.callsTo('PUT', /mapping$/)).toHaveLength(0);
    });

    it('keeps the edits and shows the server message when the save fails', async () => {
      await openMapping();
      fireEvent.change(endpoint(), { target: { value: 'https://api.example.com/documents' } });
      server.failNext('PUT', /mapping$/, 400, 'Endpoint host is not allowed.');
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Endpoint host is not allowed.');
      expect(endpoint()).toHaveValue('https://api.example.com/documents');
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    });

    it('preserves unknown keys from the stored configuration on save', async () => {
      await openMapping();
      fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
      fireEvent.change(screen.getByLabelText('JSON editor'), { target: { value: '{"legacyFlag":true,"apiConfiguration":{"endpointUrl":"https://api.example.com/documents","timeoutSeconds":30}}' } });
      fireEvent.click(screen.getByRole('button', { name: 'Visual' }));
      await screen.findByRole('region', { name: 'Field Mapping' });
      expect(endpoint()).toHaveValue('https://api.example.com/documents');
      fireEvent.change(screen.getByLabelText('API Property Name for invoiceNumber'), { target: { value: 'DocumentNumber' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(server.callsTo('PUT', /mapping$/)).toHaveLength(1));
      expect(server.callsTo('PUT', /mapping$/)[0].body).toMatchObject({ legacyFlag: true, apiConfiguration: { endpointUrl: 'https://api.example.com/documents', timeoutSeconds: 30, httpMethod: 'POST' } });
    });

    it('protects unsaved mapping changes on Cancel', async () => {
      const onClose = await openMapping();
      fireEvent.change(endpoint(), { target: { value: 'https://api.example.com/documents' } });
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.getByRole('alertdialog', { name: 'Discard changes dialog' })).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe('classifier tab', () => {
    const nav = () => within(screen.getByRole('navigation', { name: 'Package files' }));
    async function openClassifier() {
      const onClose = await open();
      fireEvent.click(nav().getByRole('button', { name: 'Classifier' }));
      await screen.findByRole('region', { name: 'Classification Summary' });
      return onClose;
    }
    const summary = () => screen.getByRole('region', { name: 'Classification Summary' });

    it('defaults to the required schema fields at High weight, 70% minimum score and auto assign on', async () => {
      await openClassifier();
      const table = screen.getByRole('table', { name: 'Classification fields' });
      expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Field Name', 'Use For Classification', 'Weight']);
      // invoice-processing: invoiceNumber and invoiceDate are required, the other eight are not.
      expect(screen.getByLabelText('Use invoiceNumber for classification')).toBeChecked();
      expect(screen.getByLabelText('Weight for invoiceNumber')).toHaveValue('High');
      expect(screen.getByLabelText('Use dueDate for classification')).not.toBeChecked();
      expect(screen.getByLabelText('Weight for dueDate')).toBeDisabled();
      expect(screen.getByRole('slider', { name: 'Minimum Match Score' })).toHaveValue('70');
      expect(screen.getByRole('checkbox', { name: 'Auto Assign Schema' })).toBeChecked();
      expect(summary()).toHaveTextContent('Fields Enabled2');
      expect(summary()).toHaveTextContent('High Weight2');
      expect(summary()).toHaveTextContent('Minimum Score70%');
      expect(summary()).toHaveTextContent('Auto AssignEnabled');
    });

    it('enables a field, sets its weight, score and auto assign, tracks dirty state and saves the classifier artifact', async () => {
      await openClassifier();
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
      fireEvent.click(screen.getByLabelText('Use dueDate for classification'));
      fireEvent.change(screen.getByLabelText('Weight for dueDate'), { target: { value: 'Low' } });
      fireEvent.change(screen.getByRole('slider', { name: 'Minimum Match Score' }), { target: { value: '85' } });
      fireEvent.click(screen.getByRole('checkbox', { name: 'Auto Assign Schema' }));
      expect(summary()).toHaveTextContent('Fields Enabled3');
      expect(summary()).toHaveTextContent('Low Weight1');
      expect(summary()).toHaveTextContent('Minimum Score85%');
      expect(summary()).toHaveTextContent('Auto AssignDisabled');
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(server.callsTo('PUT', /\/invoice-processing\/classifier$/)).toHaveLength(1));
      const put = server.callsTo('PUT', /\/classifier$/)[0];
      expect(put.headers['If-Match'] ?? put.headers['if-match']).toBe('"1"');
      const body = put.body as { minimumMatchScore: number; autoAssignSchema: boolean; classificationFields: Array<{ fieldName: string; enabled: boolean; weight: string }> };
      expect(body).toMatchObject({ minimumMatchScore: 85, autoAssignSchema: false });
      expect(body.classificationFields).toHaveLength(10);
      expect(body.classificationFields).toContainEqual({ fieldName: 'dueDate', enabled: true, weight: 'Low' });
      expect(body.classificationFields).toContainEqual({ fieldName: 'invoiceNumber', enabled: true, weight: 'High' });
      expect(await screen.findByRole('status')).toHaveTextContent('classifier.json saved.');
    });

    it('requires at least one enabled field and blocks Save with a message', async () => {
      await openClassifier();
      fireEvent.click(screen.getByLabelText('Use invoiceNumber for classification'));
      fireEvent.click(screen.getByLabelText('Use invoiceDate for classification'));
      expect(screen.getAllByText('At least one field must be enabled for document classification.').length).toBeGreaterThan(0);
      expect(within(screen.getByRole('list', { name: 'Classifier validation summary' })).getByText('At least one field must be enabled for document classification.')).toBeInTheDocument();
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
    fireEvent.change(screen.getByLabelText('Description for invoiceNumber'), { target: { value: 'edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('alertdialog', { name: 'Discard changes dialog' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('shows a clear error when the package cannot be loaded', async () => {
    render(<SchemaPackageEditor packageId="missing" onClose={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Package not found.');
  });

  it('opens from a direct link without any other page chrome', async () => {
    render(<MemoryRouter initialEntries={['/admin/schemas/invoice-processing']}><Routes><Route path="/admin/schemas/:packageId" element={<SchemaPackageWorkspacePage />} /><Route path="/admin/schemas" element={<p>catalog</p>} /></Routes></MemoryRouter>);
    expect(await screen.findByRole('region', { name: 'Schema editor' })).toBeInTheDocument();
    await screen.findByRole('grid');
    fireEvent.click(screen.getByRole('button', { name: '← Schemas' }));
    expect(await screen.findByText('catalog')).toBeInTheDocument();
  });
});

describe('SchemaPackageEditor rules section', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  async function openJson(json: string) {
    render(<SchemaPackageEditor packageId="invoice-processing" onClose={vi.fn()} />);
    await screen.findByRole('grid');
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.change(screen.getByLabelText('JSON editor'), { target: { value: json } });
    fireEvent.click(screen.getByRole('button', { name: 'Visual' }));
  }

  it('lists rules from the schema payload read-only, with a count, and Add Field below the grid', async () => {
    await openJson('{"fields":[{"name":"a","type":"string"}],"rules":[{"name":"Total Validation","type":"CrossFieldValidation","severity":"error","expression":"net + tax == total","reviewerMessage":"Totals differ"}]}');
    expect(screen.getByRole('heading', { name: 'Rules (1)' })).toBeInTheDocument();
    const grid = screen.getByRole('grid', { name: 'Rules grid' });
    expect(within(grid).getByText('Total Validation')).toBeInTheDocument();
    expect(within(grid).getByText('Cross Field')).toBeInTheDocument();
    expect(within(grid).getByText(/Error/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Rule/ })).toBeNull();
    const fieldsGrid = screen.getAllByRole('grid')[0];
    const addField = screen.getByRole('button', { name: 'Add Field' });
    expect(fieldsGrid.compareDocumentPosition(addField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows an informational empty state when the payload has no rules', async () => {
    await openJson('{"fields":[{"name":"a","type":"string"}]}');
    expect(screen.getByText('No Rules Defined')).toBeInTheDocument();
  });
});
