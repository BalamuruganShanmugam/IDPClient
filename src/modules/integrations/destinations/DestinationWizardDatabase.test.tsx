import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DestinationWizard } from './DestinationWizard';
import * as api from './destinationsApi';
import * as envApi from '../environment/environmentVariablesApi';
import * as catalogApi from '@/features/schema-management/catalog/api/schemaCatalogApi';
import { readMappings } from './destinationConfig';
import type { DatabaseColumnInfo, DatabaseInspection, DatabaseSchemaChange } from './databaseTables';

const SCHEMA = { fields: [
  { name: 'invoiceNumber', displayName: 'Invoice Number', type: 'string' },
  { name: 'vendorName', displayName: 'Vendor Name', type: 'string' },
] };
const col = (name: string): DatabaseColumnInfo => ({ name, type: 'nvarchar', isPrimaryKey: false, nullable: true, hasDefault: false, generated: false, required: false });

function renderWizard(initialConfig: Record<string, string>, inspection: DatabaseInspection) {
  vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
  vi.spyOn(catalogApi, 'listSchemaPackages').mockResolvedValue({ items: [{ packageId: 'p1', schemaName: 'Invoice' }] } as never);
  vi.spyOn(catalogApi, 'getSchemaPackage').mockResolvedValue({ packageId: 'p1', schemaName: 'Invoice', schema: SCHEMA } as never);
  vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([]);
  const inspect = vi.spyOn(api, 'inspectTables').mockResolvedValue(inspection);
  vi.spyOn(api, 'listTables').mockResolvedValue([{ name: 'Invoices', managed: true }]);
  const onSave = vi.fn(async (_name: string, _cfg: Record<string, string>, _changes?: DatabaseSchemaChange[]) => undefined);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DestinationWizard kind="Database" initialName="Finance DB" initialConfig={{ server: 's', database: 'd', ...initialConfig }} onCancel={() => {}} onSave={onSave} />
    </QueryClientProvider>,
  );
  return { inspect, onSave };
}

describe('database destination wizard', () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it('turns an older create-tables mapping into one section and hands its unmarked table to Bold IDP on save', async () => {
    const legacy = { mode: 'create', addMissingColumns: 'true', schemaMappings: JSON.stringify({ Invoice: { mode: 'create', table: 'Invoices', columnNames: '{"invoiceNumber":"INV_NO"}' } }) };
    const { inspect, onSave } = renderWizard(legacy, { main: { table: 'Invoices', exists: true, managed: false, columns: [col('INV_NO'), col('vendorName')] }, children: {} });
    await userEvent.click(screen.getByRole('tab', { name: '2. Field Mapping' }));

    expect(await screen.findByRole('switch', { name: /Let Bold IDP manage this table/ }, { timeout: 3000 })).toBeChecked();
    expect(inspect.mock.calls[0][1]).toBe('Invoice');
    expect(screen.getByText('Managed by Bold IDP')).toBeInTheDocument();
    expect((screen.getByLabelText('Column for invoiceNumber') as HTMLInputElement).value).toBe('INV_NO');

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const [, cfg, changes] = onSave.mock.calls[0];
    expect(changes).toEqual([{ kind: 'manage', table: 'Invoices' }]);
    expect([cfg.mode, cfg.addMissingColumns]).toEqual([undefined, undefined]);
    const entry = readMappings(cfg).Invoice;
    expect(entry).toMatchObject({ table: 'Invoices', columnMap: '{"invoiceNumber":"INV_NO"}' });
    expect([entry.mode, entry.columnNames]).toEqual([undefined, undefined]);
  });

  it("remembers someone else's table so a missing table is never created, with no preview or test write on the mapping step", async () => {
    const { onSave } = renderWizard(
      { schemaMappings: JSON.stringify({ Invoice: { table: 'Erp', columnMap: '{"invoiceNumber":"inv_no"}' } }) },
      { main: { table: 'Erp', exists: true, managed: false, columns: [col('inv_no')] }, children: {} },
    );
    await userEvent.click(screen.getByRole('tab', { name: '2. Field Mapping' }));
    expect(await screen.findByText('Existing table', {}, { timeout: 3000 })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Test write' })).toBeNull();
    expect(screen.queryByLabelText('Preview with')).toBeNull();
    expect(screen.queryByText(/sample data/i)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const [, cfg, changes] = onSave.mock.calls[0];
    expect(readMappings(cfg).Invoice.expectExisting).toBe('true');
    expect(changes).toEqual([]);
  });

  it('shows the connection test result next to the Test Connection button', async () => {
    vi.spyOn(api, 'testUnsavedDestination').mockResolvedValueOnce({ result: 'Failed', message: 'Login failed for user sa.' })
      .mockResolvedValue({ result: 'Success', message: 'Connected to d.' });
    renderWizard({}, { main: { table: 'Invoice', exists: false, managed: false, columns: [] }, children: {} });
    const button = screen.getByRole('button', { name: 'Test Connection' });
    await userEvent.click(button);
    const result = await screen.findByRole('status', { name: 'Connection test result' });
    expect(result).toHaveTextContent('Connection failed Login failed for user sa.');
    // Right under the button: the result comes before the steps in the dialog.
    expect(result.compareDocumentPosition(screen.getByRole('tablist')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(button);
    expect(await screen.findByText('Connected to d.')).toBeInTheDocument();
    // It floats over the content, so nothing below it moves, and it can be dismissed.
    expect(screen.getByRole('status', { name: 'Connection test result' })).toHaveStyle({ position: 'absolute' });
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss connection test result' }));
    expect(screen.queryByRole('status', { name: 'Connection test result' })).toBeNull();
    await userEvent.click(button);
    await screen.findByRole('status', { name: 'Connection test result' });
    // Changing the connection makes the result stale.
    await userEvent.type(screen.getByLabelText(/Server/), 'x');
    expect(screen.queryByRole('status', { name: 'Connection test result' })).toBeNull();
  });

  it('blocks saving while two fields would share one column', async () => {
    const { onSave } = renderWizard(
      { schemaMappings: JSON.stringify({ Invoice: { table: 'Invoices', columnMap: '{"invoiceNumber":"vendorName"}' } }) },
      { main: { table: 'Invoices', exists: true, managed: true, columns: [col('invoiceNumber'), col('vendorName')] }, children: {} },
    );
    await userEvent.click(screen.getByRole('tab', { name: '2. Field Mapping' }));
    expect(await screen.findByText('Managed by Bold IDP', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByText(/Invoice, invoiceNumber: vendorName is already the column of vendorName/)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
});
