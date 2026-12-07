import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@syncfusion/ej2-react-splitbuttons', () => ({
  SplitButtonComponent: ({ content, items, click, select, disabled }: { disabled?: boolean; content?: string; items?: { id: string; text: string; disabled?: boolean }[]; click?: () => void; select?: (a: { item: { id: string } }) => void }) => (
    <div><button type="button" disabled={disabled} onClick={click}>{content}</button>{items?.map((i) => <button key={i.id} type="button" disabled={i.disabled} onClick={() => select?.({ item: { id: i.id } })}>{i.text}</button>)}</div>
  ),
}));
vi.mock('@syncfusion/ej2-react-notifications', async () => {
  const React = await import('react');
  class ToastComponent extends React.Component<Record<string, unknown>, { toasts: { title: string; content: string; cssClass: string }[] }> {
    state = { toasts: [] as { title: string; content: string; cssClass: string }[] };
    show(model: { title: string; content: string; cssClass: string }) { this.setState((s) => ({ toasts: [...s.toasts, model] })); }
    render() { return <div>{this.state.toasts.map((t, i) => <div key={i} data-testid="toast" data-kind={t.cssClass}><b>{t.title}</b><span>{t.content}</span></div>)}</div>; }
  }
  return { ToastComponent };
});
vi.mock('@syncfusion/ej2-react-buttons', () => ({
  ButtonComponent: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
  SwitchComponent: ({ checked, disabled, change, htmlAttributes }: { checked?: boolean; disabled?: boolean; change?: (a: { checked: boolean }) => void; htmlAttributes?: Record<string, string> }) => <input type="checkbox" role="switch" defaultChecked={checked} disabled={disabled} onChange={(e) => change?.({ checked: e.target.checked })} {...htmlAttributes} />,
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
    Inject: () => null, Page: () => null, Resize: () => null, Sort: () => null, RowDD: () => null, Toolbar: () => null,
  };
});

vi.mock('../../workspace/SchemaPackageEditor', () => ({
  SchemaPackageEditor: ({ packageId, onClose }: { packageId: string; onClose: () => void }) => <section role="region" aria-label="Schema editor" data-package={packageId}><button type="button" onClick={onClose}>← Schemas</button></section>,
}));

import { SchemaCatalogGrid } from '../components/SchemaCatalogGrid';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';
import { schemaPackageDefinitions } from '../mocks/schemaPackageDefinitions';

async function renderReady(props: React.ComponentProps<typeof SchemaCatalogGrid> = {}) {
  render(<SchemaCatalogGrid {...props} />);
  await screen.findByRole('grid');
}

describe('SchemaCatalogGrid', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('loads the grid rows from the server list endpoint', async () => {
    await renderReady();
    const calls = server.callsTo('GET', /\/api\/v1\/schema-packages$/);
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0].query.get('page')).toBe('1');
  });

  it('renders the catalog shell with primary actions and informational messages', async () => {
    await renderReady();
    expect(screen.getByRole('heading', { name: 'Schema Catalog' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New Schema' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import Package' })).toBeInTheDocument();
    expect(screen.getByText('Prebuilt schemas ship with Bold IDP. You can edit them and reset them to the original at any time.')).toBeInTheDocument();
    expect(screen.getByText('Disabled types are not offered in the classifier or in Review. Documents of a disabled type go to review as Unknown.')).toBeInTheDocument();
  });

  it('renders the reference columns with service-derived rows, field and rule counts', async () => {
    await renderReady();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Package Name', 'Source', 'Version', 'Fields', 'Rules', 'Status', 'Actions']);
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(5);
    const invoice = rows[0];
    expect(invoice).toHaveTextContent('Invoice');
    const cells = Array.from(invoice.querySelectorAll('[role="gridcell"]')).map((c) => c.textContent);
    expect(cells[3]).toBe(String(schemaPackageDefinitions['invoice-processing'].fields.length));
    expect(cells[4]).toBe(String(schemaPackageDefinitions['invoice-processing'].rules.length));
    expect(screen.getAllByRole('switch')).toHaveLength(6);
  });

  it('shows the review-style card and pagination footer driven by the server total', async () => {
    await renderReady();
    expect(screen.getByRole('heading', { name: 'Schema Packages' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'schema packages pagination' })).toHaveTextContent('Showing 1-5 of 5 schema packages');
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '25' } });
    await waitFor(() => expect(server.calls.some((c) => c.query.get('pageSize') === '25')).toBe(true));
  });

  it('has no View action and shows only governance-allowed menu actions', async () => {
    await renderReady();
    expect(screen.queryByRole('button', { name: 'View' })).not.toBeInTheDocument();
    // Receipt (row 3) has canEdit=false and no allowed actions besides the server's View: no menu items, switch locked.
    const receiptRow = screen.getAllByRole('row')[2];
    expect(receiptRow).not.toHaveTextContent('Delete');
    expect(receiptRow.querySelector('input[role="switch"]')).toBeDisabled();
  });

  it('lets a System package be edited but never deleted', async () => {
    await renderReady();
    const invoiceRow = screen.getAllByRole('row')[0];
    expect(within(invoiceRow).getByRole('button', { name: 'Edit' })).toBeEnabled();
    expect(within(invoiceRow).getByRole('button', { name: 'Export' })).toBeInTheDocument();
    expect(within(invoiceRow).getByRole('button', { name: 'Duplicate' })).toBeInTheDocument();
    expect(within(invoiceRow).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('maps the server row shape (id, canEdit, capitalised allowedActions) without throwing', async () => {
    await renderReady();
    const invoiceRow = screen.getAllByRole('row')[0];
    expect(invoiceRow).toHaveTextContent('Invoice');
    expect(invoiceRow.querySelector('input[role="switch"]')).toBeEnabled();
    expect(within(invoiceRow).getByRole('button', { name: 'Edit' })).toBeEnabled();
  });

  it('wires New Schema, Import Package, Edit, Export and Delete', async () => {
    await renderReady();
    fireEvent.click(screen.getByRole('button', { name: 'New Schema' }));
    expect(screen.getByRole('dialog', { name: 'Create New Schema' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Import Package' }));
    expect(screen.getByRole('dialog', { name: 'Import Dialog' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    expect(await screen.findByRole('region', { name: 'Schema editor' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
    fireEvent.click(screen.getAllByRole('button', { name: '← Schemas' })[0]);
    await screen.findByRole('heading', { name: 'Schema Catalog' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Export' })[0]);
    expect(await screen.findByRole('dialog', { name: 'Export Package Dialog' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Download Package' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    expect(screen.getByRole('button', { name: 'Confirm Delete' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Replaced by v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));
    await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Schema package was removed successfully.'));
    expect(screen.queryByRole('alertdialog', { name: 'Delete Package Dialog' })).toBeNull();
  });

  it('persists enable and disable through the lifecycle service and refreshes the grid', async () => {
    await renderReady();
    const toggle = screen.getByLabelText('Enable Invoice Processing');
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Schema package deactivated successfully.'));
    await waitFor(() => expect(screen.getByLabelText('Enable Invoice Processing')).not.toBeChecked());
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(screen.getAllByTestId('toast')[1]).toHaveTextContent('Schema package activated successfully.'));
    expect(screen.getAllByTestId('toast')[0]).toHaveTextContent('Schema Deactivated');
    await waitFor(() => expect(screen.getByLabelText('Enable Invoice Processing')).toBeChecked());
  });

  it('shows the documents still on a schema before deactivating it, and Cancel keeps it active', async () => {
    await renderReady();
    const invoice = 'invoice-processing';
    server.setUsage(invoice, { underReview: 3, openNow: 1, processing: 2 });
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    const dialog = await screen.findByRole('alertdialog', { name: 'Deactivate Package Dialog' });
    expect(dialog).toHaveTextContent('3 documents are under review (1 open by a reviewer now) and 2 documents are still processing');
    expect(dialog).toHaveTextContent('They are not reprocessed. They finish with this schema as it is now');
    expect(dialog).toHaveTextContent('New documents are no longer matched to this schema after you deactivate it.');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog', { name: 'Deactivate Package Dialog' })).toBeNull();
    expect(server.callsTo('POST', /\/disable$/)).toHaveLength(0);
    await waitFor(() => expect(screen.getByLabelText('Enable Invoice Processing')).toBeChecked());

    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    fireEvent.click(within(await screen.findByRole('alertdialog', { name: 'Deactivate Package Dialog' })).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Schema package deactivated successfully.'));
    expect(server.callsTo('POST', /\/disable$/)).toHaveLength(1);
  });

  it('deactivates straight away when no document uses the schema', async () => {
    await renderReady();
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Schema package deactivated successfully.'));
    expect(screen.queryByRole('alertdialog', { name: 'Deactivate Package Dialog' })).toBeNull();
  });

  it('shows the documents still on a schema in the delete dialog', async () => {
    await renderReady();
    server.setUsage('purchase-orders', { underReview: 1, processing: 0 });
    const purchase = screen.getAllByRole('row').find((r) => r.textContent?.includes('Purchase'))!;
    fireEvent.click(within(purchase).getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Package Dialog' });
    await waitFor(() => expect(dialog).toHaveTextContent('1 document is under review with the'));
    expect(dialog).toHaveTextContent('after you delete it.');
  });

  it('updates the row in place without reloading the package list', async () => {
    await renderReady();
    const listCalls = () => server.callsTo('GET', /\/api\/v1\/schema-packages$/).length;
    const before = listCalls();
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(screen.getByLabelText('Enable Invoice Processing')).not.toBeChecked());
    expect(listCalls()).toBe(before);
  });

  it('shows a generic error toast, never the raw server message, when disabling fails', async () => {
    await renderReady();
    server.failNext('POST', /\/disable$/, 500, 'Server rejected the change.');
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    const toast = await screen.findByTestId('toast');
    expect(toast).toHaveTextContent('Operation Failed');
    expect(toast).toHaveTextContent('Unable to update schema status. Please try again.');
    expect(toast).not.toHaveTextContent('Server rejected');
    await waitFor(() => expect(screen.getByLabelText('Enable Invoice Processing')).toBeChecked());
  });

  it('shows the server reason in a warning toast when activation is rejected and restores the switch', async () => {
    await renderReady();
    server.failNext('POST', /\/receipt-processing\/enable$/, 409, 'A schema needs at least one field.');
    fireEvent.click(screen.getByLabelText('Enable Receipt Processing'));
    const toast = await screen.findByTestId('toast');
    expect(toast).toHaveAttribute('data-kind', 'e-toast-warning');
    expect(toast).toHaveTextContent('Schema Activation Blocked');
    expect(toast).toHaveTextContent('A schema needs at least one field.');
    await waitFor(() => expect(screen.getByLabelText('Enable Receipt Processing')).not.toBeChecked());
  });

  it('shows the conflict reason when a delete is rejected', async () => {
    await renderReady();
    const rows = screen.getAllByRole('row');
    const purchase = rows.find((r) => r.textContent?.includes('Purchase'))!;
    fireEvent.click(within(purchase).getByRole('button', { name: 'Delete' }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'cleanup' } });
    server.failNext('DELETE', /\/purchase-orders$/, 409, 'The package changed. Reload and try again.');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Unable to delete schema. The package changed. Reload and try again.'));
  });

  it('keeps Edit open for an inactive schema (it is configured before activation) and locks Duplicate and Export', async () => {
    await renderReady();
    const rows = screen.getAllByRole('row');
    const receipt = rows.find((r) => r.textContent?.includes('Receipt'))!;
    expect(within(receipt).getByRole('button', { name: 'Edit' })).toBeEnabled();
    ['Duplicate', 'Export', 'Delete'].forEach((name) => expect(within(receipt).queryByRole('button', { name })).toBeNull());
    const invoice = rows.find((r) => r.textContent?.includes('Invoice'))!;
    expect(within(invoice).getByRole('button', { name: 'Edit' })).toBeEnabled();
    expect(within(invoice).getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });

  it('shows Active / Inactive status labels', async () => {
    await renderReady();
    expect(screen.getAllByText('Active').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Inactive').length).toBeGreaterThan(0);
  });

  it('sends the lifecycle POST, delete and export requests to the server', async () => {
    await renderReady();
    fireEvent.click(screen.getAllByRole('button', { name: 'Export' })[0]);
    await screen.findByRole('button', { name: 'Download Package' });
    expect(server.callsTo('GET', /\/invoice-processing\/export$/)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(server.callsTo('POST', /\/invoice-processing\/disable$/)).toHaveLength(1));
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Replaced by v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => expect(server.callsTo('DELETE', /\/purchase-orders$/)).toHaveLength(1));
    expect(server.callsTo('DELETE', /\/purchase-orders$/)[0].query.get('reason')).toBe('Replaced by v2');
  });

  it('hides deleted packages by default and lists them when Show archived is enabled', async () => {
    await renderReady();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Retired' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));
    expect(server.callsTo('GET', /schema-packages$/).at(-1)?.query.get('includeArchived')).toBeNull();
    fireEvent.click(screen.getByLabelText('Show archived'));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(5));
    expect(server.callsTo('GET', /schema-packages$/).at(-1)?.query.get('includeArchived')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument();
  });

  it('shows the error state when the list request fails', async () => {
    server.failNext('GET', /schema-packages$/, 500, 'Server exploded.');
    render(<SchemaCatalogGrid />);
    expect(await screen.findByText('Unable To Load Schema Packages')).toBeInTheDocument();
    expect(screen.getByText('Server exploded.')).toBeInTheDocument();
  });

  it('renders Delete as a portal modal, closes on Escape, and shows an error toast when delete fails', async () => {
    await renderReady();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Package Dialog' });
    expect(dialog.closest('section[aria-label="Schema Catalog"]')).toBeNull();
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();

    server.failNext('DELETE', /\/purchase-orders$/, 500, 'boom');
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Unable to delete schema.'));
    expect(screen.getByTestId('toast')).not.toHaveTextContent('boom');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('renders Export as a portal modal with package details', async () => {
    await renderReady();
    fireEvent.click(screen.getAllByRole('button', { name: 'Export' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Export Package Dialog' });
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    await screen.findByRole('button', { name: 'Download Package' });
    expect(dialog).toHaveTextContent('Invoice Processing');
    expect(dialog).toHaveTextContent('invoice-processing-');
  });

  it('keeps the switch usable (not greyed out) after a toggle, so it can be toggled back repeatedly', async () => {
    await renderReady();
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
      await waitFor(() => expect(screen.getAllByTestId('toast')).toHaveLength(i * 2 + 1));
      expect(screen.getByLabelText('Enable Invoice Processing')).toBeEnabled();
      fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
      await waitFor(() => expect(screen.getAllByTestId('toast')).toHaveLength(i * 2 + 2));
      expect(screen.getByLabelText('Enable Invoice Processing')).toBeEnabled();
    }
    expect(server.callsTo('POST', /\/invoice-processing\/(en|dis)able$/)).toHaveLength(6);
  });

  it('toggling one row does not re-render the other rows or reload the list', async () => {
    await renderReady();
    const other = screen.getByLabelText('Enable Purchase Orders');
    const before = server.callsTo('GET', /\/api\/v1\/schema-packages$/).length;
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(screen.getByTestId('toast')).toBeInTheDocument());
    expect(screen.getByLabelText('Enable Purchase Orders')).toBe(other);
    expect(server.callsTo('GET', /\/api\/v1\/schema-packages$/).length).toBe(before);
  });

  it('an inactive prebuilt schema never opens an empty menu: Duplicate and Export stay listed, disabled', async () => {
    await renderReady();
    const rowOf = () => screen.getAllByRole('row').find((r) => r.textContent?.includes('Invoice Processing'))!;
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(within(rowOf()).getByText('Inactive')).toBeInTheDocument());
    ['Duplicate', 'Export'].forEach((name) => expect(within(rowOf()).getByRole('button', { name })).toBeDisabled());
    expect(within(rowOf()).queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('locks Duplicate and Export as soon as it is deactivated and unlocks them when activated again; Edit stays open', async () => {
    await renderReady();
    const rowOf = () => screen.getAllByRole('row').find((r) => r.textContent?.includes('Invoice Processing'))!;
    expect(within(rowOf()).getByRole('button', { name: 'Export' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(within(rowOf()).getByRole('button', { name: 'Export' })).toBeDisabled());
    expect(within(rowOf()).getByRole('button', { name: 'Edit' })).toBeEnabled();
    expect(within(rowOf()).getByText('Inactive')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Enable Invoice Processing'));
    await waitFor(() => expect(within(rowOf()).getByRole('button', { name: 'Export' })).toBeEnabled());
    expect(within(rowOf()).getByText('Active')).toBeInTheDocument();
  });
});
