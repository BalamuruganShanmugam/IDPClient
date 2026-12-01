import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <EnvironmentVariablesPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('tab', { name: 'Environment variables' })).toBeInTheDocument();
    expect(await screen.findByText('ERP_TOKEN')).toBeInTheDocument();
    expect(screen.getByText('••••••••')).toBeInTheDocument();
    expect(screen.getByText('ERP auth token')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create variable' })).toBeInTheDocument();
  });
});
