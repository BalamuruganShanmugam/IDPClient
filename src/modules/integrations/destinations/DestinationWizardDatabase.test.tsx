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

    expect(await screen.findByText('Let Bold IDP manage table Invoices', {}, { timeout: 3000 })).toBeInTheDocument();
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

  it("remembers someone else's table so a missing table is never created, and test-writes the previewed document", async () => {
    const send = vi.spyOn(api, 'sendSampleToDestination').mockResolvedValue({ result: 'Success', message: 'Check passed: would write 1 row(s) into dbo.Erp. Nothing was saved.' });
    const { onSave } = renderWizard(
      { schemaMappings: JSON.stringify({ Invoice: { table: 'Erp', columnMap: '{"invoiceNumber":"inv_no"}' } }) },
      { main: { table: 'Erp', exists: true, managed: false, columns: [col('inv_no')] }, children: {} },
    );
    await userEvent.click(screen.getByRole('tab', { name: '2. Field Mapping' }));
    expect(await screen.findByText('Existing table', {}, { timeout: 3000 })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Test write' }));
    expect(await screen.findByText(/Nothing was saved/)).toBeInTheDocument();
    expect(send.mock.calls[0][2]).toMatchObject({ schemaName: 'Invoice' });

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const [, cfg, changes] = onSave.mock.calls[0];
    expect(readMappings(cfg).Invoice.expectExisting).toBe('true');
    expect(changes).toEqual([]);
  });
});
