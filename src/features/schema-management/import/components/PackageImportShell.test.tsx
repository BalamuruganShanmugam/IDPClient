import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PackageImportShell } from './PackageImportShell';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

describe('PackageImportShell', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('blocks import until a file is chosen', () => {
    render(<PackageImportShell />);
    fireEvent.click(screen.getByRole('button', { name: 'Import Package' }));
    expect(screen.getByRole('heading', { name: 'Import Package' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
    expect(screen.getByText('Choose a .zip package file to continue.')).toBeInTheDocument();
    for (const row of ['Package Source', 'Package Version', 'Schema Version', 'Field Count', 'Rule Count', 'Warnings', 'Errors', 'Name Conflicts']) expect(screen.getByLabelText(`${row}: —`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
  });

  it('rejects a file that is not a .zip without calling the server', async () => {
    render(<PackageImportShell />);
    fireEvent.click(screen.getByRole('button', { name: 'Import Package' }));
    fireEvent.change(screen.getByLabelText('Package File'), { target: { files: [new File(['x'], 'schema.json')] } });
    expect(await screen.findByText('The package must be a .zip file exported from Bold IDP.')).toBeInTheDocument();
    expect(server.callsTo('POST', /import\/validate$/)).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
  });

  it('validates on the server, shows the preview, imports and offers to open the schema', async () => {
    const onOpenPackage = vi.fn();
    const onImported = vi.fn();
    render(<PackageImportShell onOpenPackage={onOpenPackage} onImported={onImported} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import Package' }));
    const file = new File(['zip'], 'InvoicePackage.zip', { type: 'application/zip' });
    fireEvent.change(screen.getByLabelText('Package File'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled());
    expect(server.callsTo('POST', /import\/validate$/)).toHaveLength(1);
    expect(server.callsTo('POST', /schema-packages\/import$/)).toHaveLength(0);
    expect(screen.getByLabelText('Schema Name: Imported Invoice Package')).toBeInTheDocument();
    expect(screen.getByLabelText('Document Type: Invoice')).toBeInTheDocument();
    for (const row of ['Package Source: Imported', 'Package Version: 1.0.0', 'Schema Version: 1.0', 'Field Count: 12', 'Rule Count: 3', 'Warnings: 1', 'Errors: 0', 'Name Conflicts: 0']) expect(screen.getByLabelText(row)).toBeInTheDocument();
    const warnings = screen.getByRole('list', { name: 'Import warnings' });
    expect(warnings).toHaveTextContent('One mapping is a placeholder.');
    // Schema.md: implementation file names are not shown to the user.
    expect(warnings).not.toHaveTextContent('mapping-001.json');

    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Imported Invoice Package was imported and is active.');
    expect(server.callsTo('POST', /schema-packages\/import$/)).toHaveLength(1);
    expect(onImported).toHaveBeenCalledWith(expect.objectContaining({ packageId: 'imported-invoice-001', status: 'Enabled' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Schema' }));
    expect(onOpenPackage).toHaveBeenCalledWith('/admin/schemas/imported-invoice-001');
  });

  it('shows the server error and stays open when validation fails', async () => {
    server.failNext('POST', /import\/validate$/, 400, 'Package manifest is invalid.');
    const onOpenPackage = vi.fn();
    render(<PackageImportShell onOpenPackage={onOpenPackage} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import Package' }));
    fireEvent.change(screen.getByLabelText('Package File'), { target: { files: [new File(['x'], 'bad.zip')] } });
    expect(await screen.findByText('Package manifest is invalid.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
    expect(onOpenPackage).not.toHaveBeenCalled();
  });
});
