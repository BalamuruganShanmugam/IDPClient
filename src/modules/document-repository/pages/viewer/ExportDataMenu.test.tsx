import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RepositoryApi } from '@/services/document.service';
import { ExportDataMenu } from './ExportDataMenu';

describe('ExportDataMenu', () => {
  afterEach(() => vi.restoreAllMocks());

  it('offers JSON, XML, CSV and Excel and downloads the chosen format', async () => {
    const exportData = vi.spyOn(RepositoryApi, 'exportDocumentData').mockResolvedValue();
    render(<ExportDataMenu documentId="doc-1" fileName="invoice-7.pdf" />);
    await userEvent.click(screen.getByRole('button', { name: /Export Data/ }));
    expect(screen.getAllByRole('menuitem').map((m) => m.querySelector('b')?.textContent)).toEqual(['JSON', 'XML', 'CSV', 'Excel']);
    await userEvent.click(screen.getByRole('menuitem', { name: /Excel/ }));
    expect(exportData).toHaveBeenCalledWith('doc-1', 'xlsx', 'invoice-7');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('shows why an export failed', async () => {
    vi.spyOn(RepositoryApi, 'exportDocumentData').mockRejectedValue(new Error('This document has no data to export yet.'));
    render(<ExportDataMenu documentId="doc-1" fileName="a.pdf" />);
    await userEvent.click(screen.getByRole('button', { name: /Export Data/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: /JSON/ }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('no data to export yet'));
  });

  it('closes on Escape and is disabled without data', async () => {
    const { rerender } = render(<ExportDataMenu documentId="doc-1" fileName="a.pdf" />);
    await userEvent.click(screen.getByRole('button', { name: /Export Data/ }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(<ExportDataMenu documentId="doc-1" fileName="a.pdf" disabled />);
    expect(screen.getByRole('button', { name: /Export Data/ })).toBeDisabled();
  });
});
