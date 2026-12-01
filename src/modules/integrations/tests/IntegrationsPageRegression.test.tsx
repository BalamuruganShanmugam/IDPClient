import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IntegrationsPage } from '../pages/IntegrationsPage';

/**
 * Regression guard: the Integrations page rendered blank in the browser
 * because OneDriveConfigModal passed a React element as the Syncfusion
 * Dialog `header` prop, which Syncfusion compiles as a template and resolves
 * to `undefined`. React then threw "Element type is invalid ... got:
 * undefined", unmounting the whole page tree.
 */
describe('IntegrationsPage', () => {
  it('renders the integrations content instead of crashing', () => {
    expect(() =>
      render(<MemoryRouter><IntegrationsPage /></MemoryRouter>),
    ).not.toThrow();

    expect(screen.getByRole('heading', { level: 1, name: 'Integrations' })).toBeInTheDocument();
  });
});
