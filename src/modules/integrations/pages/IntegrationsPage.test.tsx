import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { IntegrationsPage } from './IntegrationsPage';

describe('IntegrationsPage', () => {
  it('shows Sources and Destinations in tabs (no Deliveries tab)', () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><IntegrationsPage /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Integrations' })).toBeInTheDocument();
    expect(screen.getByText('Manage document sources and export destinations.')).toBeInTheDocument();

    const sourcesTab = screen.getByRole('tab', { name: 'Sources' });
    const destinationsTab = screen.getByRole('tab', { name: 'Destinations' });
    expect(sourcesTab).toHaveAttribute('aria-selected', 'true');
    expect(destinationsTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.queryByRole('tab', { name: 'Deliveries' })).toBeNull();

    // Sources tab content is visible by default.
    expect(screen.getByRole('heading', { level: 2, name: 'Sources' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Destinations' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Open Sources' })).toHaveAttribute('href', '/integrations/email-sources');
    expect(screen.getByRole('link', { name: 'Open Environment variables' })).toHaveAttribute('href', '/integrations/environment-variables');
    expect(screen.getByRole('link', { name: 'Email (Microsoft 365, Gmail)' })).toHaveAttribute('href', '/integrations/email-sources');
    expect(screen.getByRole('link', { name: 'Watched folder (local)' })).toHaveAttribute('href', '/integrations/watched-folders');
    expect(screen.getByRole('link', { name: 'SFTP server' })).toHaveAttribute('href', '/integrations/sftp-sources');

    // Switching to Destinations tab shows Destinations content and links.
    fireEvent.click(destinationsTab);
    expect(destinationsTab).toHaveAttribute('aria-selected', 'true');
    expect(sourcesTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('heading', { level: 2, name: 'Destinations' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Sources' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Open Destinations' })).toHaveAttribute('href', '/integrations/destinations');
    expect(screen.getByRole('link', { name: 'Open Environment variables' })).toHaveAttribute('href', '/integrations/environment-variables');
    expect(screen.getAllByText('Coming Soon').length).toBeGreaterThanOrEqual(1);

    expect(screen.queryByRole('link', { name: 'Open Deliveries' })).toBeNull();
    expect(screen.queryByText('Operational Summary')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open Monitor' })).toBeNull();
    expect(screen.queryByText(/under development/i)).toBeNull();
    expect(screen.queryByText(/Return to dashboard/i)).toBeNull();
  });
});
