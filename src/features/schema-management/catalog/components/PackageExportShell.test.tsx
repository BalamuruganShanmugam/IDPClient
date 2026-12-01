import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PackageExportShell } from './PackageExportShell';
import { schemaCatalogMockPackages } from '../mocks/schemaCatalogMocks';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

describe('PackageExportShell', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('requests the export from the server and shows the download link', async () => {
    const onDownload = vi.fn();
    render(<PackageExportShell packageItem={schemaCatalogMockPackages[0]} onDownload={onDownload} />);
    fireEvent.click(screen.getByRole('button', { name: 'Export Package' }));
    expect(await screen.findByRole('button', { name: 'Download Package' })).toBeInTheDocument();
    expect(onDownload).toHaveBeenCalledWith('/api/v1/schema-packages/invoice-processing/export/download');
    expect(server.callsTo('GET', /\/export$/)).toHaveLength(1);
  });

  it('downloads the zip from the download endpoint with the bearer token', async () => {
    localStorage.setItem('bold-idp-auth-token', 'tok');
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const base = globalThis.fetch;
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => (String(input).endsWith('/export/download') ? new Response('zip') : base(input, init)));
    render(<PackageExportShell packageItem={schemaCatalogMockPackages[0]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Export Package' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download Package' }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
    const call = spy.mock.calls.find(([url]) => String(url).endsWith('/export/download'));
    expect((call?.[1]?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    localStorage.removeItem('bold-idp-auth-token');
  });

  it('shows the server error when the export is rejected', async () => {
    server.failNext('GET', /\/export$/, 500, 'Export service unavailable.');
    render(<PackageExportShell packageItem={schemaCatalogMockPackages[0]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Export Package' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Export service unavailable.');
  });
});
