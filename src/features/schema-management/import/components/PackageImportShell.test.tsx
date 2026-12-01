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
  });

  it('uploads the file to the server and opens the returned package', async () => {
    const onOpenPackage = vi.fn();
    render(<PackageImportShell onOpenPackage={onOpenPackage} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import Package' }));
    const file = new File(['zip'], 'InvoicePackage.zip', { type: 'application/zip' });
    fireEvent.change(screen.getByLabelText('Package File'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled());
    expect(server.callsTo('POST', /import\/validate$/)).toHaveLength(1);
    expect(server.callsTo('POST', /schema-packages\/import$/)).toHaveLength(0);
    expect(screen.getByText('Warnings: 1')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Import warnings' })).toHaveTextContent('MAPPING_PLACEHOLDER');
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    await waitFor(() => expect(onOpenPackage).toHaveBeenCalledWith('/admin/schemas/imported-invoice-001'));
    expect(server.callsTo('POST', /schema-packages\/import$/)).toHaveLength(1);
  });

  it('shows the server error and stays open when the upload fails', async () => {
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
