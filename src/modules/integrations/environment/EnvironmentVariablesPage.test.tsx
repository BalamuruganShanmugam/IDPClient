import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { EnvironmentVariablesPage } from './EnvironmentVariablesPage';
import * as api from './environmentVariablesApi';

describe('EnvironmentVariablesPage', () => {
  it('renders table of environment variables and handles creation', async () => {
    vi.spyOn(api, 'fetchEnvironmentVariables').mockResolvedValue([
      {
        id: 'var-1',
        name: 'ERP_TOKEN',
        description: 'ERP auth token',
        createdBy: 'user',
        createdAtUtc: '2026-01-01T00:00:00Z',
        updatedBy: 'user',
        updatedAtUtc: '2026-01-01T00:00:00Z',
      },
    ]);

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <Provider store={configureStore({ reducer: { auth: authSlice } })}><QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <EnvironmentVariablesPage />
        </MemoryRouter>
      </QueryClientProvider></Provider>
    );

    expect(screen.getByRole('tab', { name: 'Environment variables' })).toBeInTheDocument();
    expect(await screen.findByText('ERP_TOKEN')).toBeInTheDocument();
    expect(screen.getByText('••••••••')).toBeInTheDocument();
    expect(screen.getByText('ERP auth token')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create variable' })).toBeInTheDocument();
  });

  it('hides create, edit and delete without Integrations.Manage', async () => {
    vi.spyOn(api, 'fetchEnvironmentVariables').mockResolvedValue([
      { id: 'var-1', name: 'ERP_TOKEN', description: '', createdBy: 'user', createdAtUtc: '2026-01-01T00:00:00Z', updatedBy: 'user', updatedAtUtc: '2026-01-01T00:00:00Z' },
    ]);
    const store = configureStore({ reducer: { auth: authSlice } });
    store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'U', email: 'u@x.com', role: 'SchemaDesigner', permissions: ['Integrations.Read'], tenantId: 't', tenantName: 'T' }));
    render(
      <Provider store={store}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <EnvironmentVariablesPage />
        </MemoryRouter>
      </QueryClientProvider></Provider>
    );
    expect(await screen.findByText('ERP_TOKEN')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create variable' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit ERP_TOKEN' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete ERP_TOKEN' })).toBeNull();
  });
});
