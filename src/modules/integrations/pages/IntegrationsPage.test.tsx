import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { IntegrationsPage } from './IntegrationsPage';

describe('IntegrationsPage', () => {
  it('shows the Sources and Destinations cards only (no Deliveries card)', () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><IntegrationsPage /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Integrations' })).toBeInTheDocument();
    expect(screen.getByText('Manage document sources and export destinations.')).toBeInTheDocument();
    ['Sources', 'Destinations'].forEach((name) => expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument());
    expect(screen.queryByRole('heading', { level: 2, name: 'Deliveries' })).toBeNull();
    // S-009C: Sources now opens Email sources; Destinations is still Coming Soon.
    expect(screen.getAllByText('Coming Soon').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: 'Open Email sources' })).toHaveAttribute('href', '/integrations/email-sources');
    expect(screen.getByText('Email (Microsoft 365, Gmail)')).toBeInTheDocument();
    // S-009D: Sources also opens Watched folders.
    expect(screen.getByRole('link', { name: 'Open Watched folders' })).toHaveAttribute('href', '/integrations/watched-folders');
    expect(screen.getByText('Watched folder (local)')).toBeInTheDocument();
    // S-009F: SFTP sources sit next to Watched folders.
    expect(screen.getByRole('link', { name: 'Open SFTP sources' })).toHaveAttribute('href', '/integrations/sftp-sources');
    expect(screen.getByText('SFTP server')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open Deliveries' })).toBeNull();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.queryByText('Operational Summary')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open Monitor' })).toBeNull();
    expect(screen.queryByText(/under development/i)).toBeNull();
    expect(screen.queryByText(/Return to dashboard/i)).toBeNull();
  });
});
