import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { DestinationWizard } from './DestinationWizard';
import * as api from './destinationsApi';
import * as envApi from '../environment/environmentVariablesApi';
import * as catalogApi from '@/features/schema-management/catalog/api/schemaCatalogApi';
import { samplePayload, sampleFileName } from './destinationConfig';

function renderWizard(kind: 'REST API' | 'SFTP' = 'REST API', initialConfig: Record<string, string> = { url: 'https://api.example.com' }) {
  vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DestinationWizard kind={kind} initialName="Erp" initialConfig={initialConfig} onCancel={() => {}} onSave={async () => {}} />
    </QueryClientProvider>,
  );
}

const INVOICE_SCHEMA = { fields: [
  { name: 'invoiceNumber', displayName: 'Invoice Number', type: 'string' },
  { name: 'vendorName', displayName: 'Vendor Name', type: 'string' },
  { name: 'LineItems', type: 'table', children: [{ name: 'amount', type: 'number' }] },
] };

function mockSchemas() {
  vi.spyOn(catalogApi, 'listSchemaPackages').mockResolvedValue({ items: [{ packageId: 'p1', schemaName: 'Invoice' }] } as never);
  vi.spyOn(catalogApi, 'getSchemaPackage').mockResolvedValue({ packageId: 'p1', schemaName: 'Invoice', schema: INVOICE_SCHEMA } as never);
}

describe('wizard preview', () => {
  it('shows the newest approved document by default and lets the user switch', async () => {
    vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([
      { documentId: 'd1', fileName: 'newest.pdf' }, { documentId: 'd2', fileName: 'older.pdf' },
    ]);
    vi.spyOn(api, 'fetchPreviewDocument').mockImplementation(async (id) => ({ documentId: id, fields: { invoiceNumber: id === 'd1' ? 'REAL-1' : 'REAL-2' } }));
    renderWizard();
    await userEvent.click(screen.getByRole('tab', { name: '3. Payload Preview & Sample' }));
    expect(await screen.findByText(/REAL-1/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Preview with'), 'd2');
    expect(await screen.findByText(/REAL-2/)).toBeInTheDocument();
  });

  it('falls back to labelled sample data when nothing is approved', async () => {
    vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([]);
    renderWizard();
    await userEvent.click(screen.getByRole('tab', { name: '3. Payload Preview & Sample' }));
    expect(await screen.findByText('Sample data')).toBeInTheDocument();
    expect(screen.getByText(/INV-1001/)).toBeInTheDocument();
  });
});

describe('field mapping', () => {
  it('has separate mapping and preview steps for REST and SFTP', () => {
    vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([]);
    renderWizard();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['1. Connection & Format', '2. Field Mapping', '3. Payload Preview & Sample']);
  });

  it('lists SFTP mapping after the file format, with names labelled for the chosen type', async () => {
    mockSchemas();
    vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([]);
    renderWizard('SFTP', { format: 'CSV' });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['1. Connection', '2. File Format & Naming', '3. Field Mapping', '4. File Preview & Test Send']);
    await userEvent.click(screen.getByRole('tab', { name: '3. Field Mapping' }));
    expect(await screen.findByLabelText('Column Header for invoiceNumber')).toBeInTheDocument();
    expect(screen.getByText('LineItems[1].amount')).toBeInTheDocument();
  });

  it('renames and drops fields, the preview follows, and the sample sends the previewed payload with the schema', async () => {
    mockSchemas();
    vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([{ documentId: 'd1', fileName: 'a.pdf', schemaName: 'Invoice' }]);
    vi.spyOn(api, 'fetchPreviewDocument').mockResolvedValue({ documentId: 'd1', fields: {}, payload: { invoiceNumber: 'REAL-1', vendorName: 'Contoso', LineItems: [{ amount: '5' }] } });
    const send = vi.spyOn(api, 'sendSampleToDestination').mockResolvedValue({ result: 'Success', message: 'Delivered.' });
    renderWizard();
    await userEvent.click(screen.getByRole('tab', { name: '2. Field Mapping' }));
    await userEvent.type(await screen.findByLabelText('JSON Key for invoiceNumber'), 'InvoiceNo');
    await userEvent.click(screen.getByLabelText('Include vendorName'));
    // Tables and groups have their own card; there is no format to choose.
    expect(screen.getByRole('group', { name: 'Table LineItems' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Format for LineItems.amount')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: '3. Payload Preview & Sample' }));
    const preview = await screen.findByText(/"InvoiceNo": "REAL-1"/);
    expect(preview.textContent).not.toContain('vendorName');
    expect(preview.textContent).toContain('"amount": "5"');
    await userEvent.click(screen.getByRole('button', { name: 'Send Sample Payload' }));
    expect(send).toHaveBeenCalledWith('RESTWebhook', expect.objectContaining({ fieldMappings: expect.stringContaining('InvoiceNo') }),
      { samplePayload: { invoiceNumber: 'REAL-1', vendorName: 'Contoso', LineItems: [{ amount: '5' }] }, schemaName: 'Invoice' });
  });
});

describe('preview helpers', () => {
  it('escapes XML and renders real fields', () => {
    expect(samplePayload('XML', { vendorName: 'A & B <x>' })).toContain('<vendorName>A &amp; B &lt;x&gt;</vendorName>');
  });
  it('builds the file name from the document', () => {
    expect(sampleFileName('{docType}_{id}.{ext}', 'JSON', { documentType: 'Bill', invoiceNumber: 'B-9' })).toBe('Bill_B-9.json');
  });
});

describe('format previews', () => {
  it('builds CSV and Excel previews from the fields', () => {
    const fields = { invoiceNumber: 'A-1', vendorName: 'Acme, "Inc"' };
    expect(samplePayload('CSV', fields)).toBe('"invoiceNumber","vendorName"\n"A-1","Acme, ""Inc"""');
    const excel = samplePayload('Excel', fields);
    expect(excel).toContain('Excel OpenXML');
    expect(excel).toContain('| invoiceNumber | A-1 |');
  });
});
