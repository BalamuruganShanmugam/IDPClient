import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { DestinationWizard } from './DestinationWizard';
import * as api from './destinationsApi';
import * as envApi from '../environment/environmentVariablesApi';
import { samplePayload, sampleFileName } from './destinationConfig';

function renderWizard() {
  vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DestinationWizard kind="REST API" initialName="Erp" initialConfig={{ url: 'https://api.example.com' }} onCancel={() => {}} onSave={async () => {}} />
    </QueryClientProvider>,
  );
}

describe('wizard preview', () => {
  it('shows the newest approved document by default and lets the user switch', async () => {
    vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([
      { documentId: 'd1', fileName: 'newest.pdf' }, { documentId: 'd2', fileName: 'older.pdf' },
    ]);
    vi.spyOn(api, 'fetchPreviewDocument').mockImplementation(async (id) => ({ documentId: id, fields: { invoiceNumber: id === 'd1' ? 'REAL-1' : 'REAL-2' } }));
    renderWizard();
    await userEvent.click(screen.getByRole('tab', { name: '2. Payload Preview & Sample' }));
    expect(await screen.findByText(/REAL-1/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Preview with'), 'd2');
    expect(await screen.findByText(/REAL-2/)).toBeInTheDocument();
  });

  it('falls back to labelled sample data when nothing is approved', async () => {
    vi.spyOn(api, 'fetchPreviewDocuments').mockResolvedValue([]);
    renderWizard();
    await userEvent.click(screen.getByRole('tab', { name: '2. Payload Preview & Sample' }));
    expect(await screen.findByText('Sample data')).toBeInTheDocument();
    expect(screen.getByText(/INV-1001/)).toBeInTheDocument();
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
