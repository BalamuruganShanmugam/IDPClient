import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/store/authSlice';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DestinationsPage } from './DestinationsPage';
import * as envApi from '../environment/environmentVariablesApi';

describe('DestinationsPage', () => {
  it('opens the SFTP wizard and validates the first step', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    vi.spyOn(envApi, 'fetchEnvironmentVariables').mockResolvedValue([]);
    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><DestinationsPage /></MemoryRouter>
      </QueryClientProvider></Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add SFTP' }));
    await userEvent.click(screen.getByRole('tab', { name: '2. File Format & Naming' }));
    expect(screen.getByRole('tab', { name: '2. File Format & Naming', selected: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Enter a destination name.');
  });
});

describe('column mapping helpers', () => {
  it('maps a field to a column and replaces an earlier field for the same column', async () => {
    const { setColumnField, readColumnMap } = await import('./destinationConfig');
    let cfg: Record<string, string> = { columnMap: '{}' };
    cfg = { columnMap: setColumnField(cfg, 'InvoiceNo', 'invoiceNumber') };
    cfg = { columnMap: setColumnField(cfg, 'InvoiceNo', 'vendorName') };
    expect(readColumnMap(cfg)).toEqual({ vendorName: 'InvoiceNo' });
    cfg = { columnMap: setColumnField(cfg, 'InvoiceNo', '') };
    expect(readColumnMap(cfg)).toEqual({});
  });
});
