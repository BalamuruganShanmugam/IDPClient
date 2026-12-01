import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RolesPanel } from './RolesPanel';

const cells = (label: string) => within(screen.getByText(label).closest('tr') as HTMLElement).getAllByText(/^(Yes|No)$/).map((c) => c.textContent);

describe('Admin > Roles', () => {
  it('shows the five roles in display order', () => {
    render(<RolesPanel />);
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual(['Permission', 'Tenant Administrator', 'Schema Designer', 'Document Processor', 'Manual Review Operator', 'Processing Supervisor']);
  });

  it('limits user management to the Tenant Administrator', () => {
    render(<RolesPanel />);
    expect(cells('Manage users and roles')).toEqual(['Yes', 'No', 'No', 'No', 'No']);
  });

  it('lets every role upload documents and only review roles open the queue', () => {
    render(<RolesPanel />);
    expect(cells('Upload and view documents')).toEqual(['Yes', 'Yes', 'Yes', 'Yes', 'Yes']);
    expect(cells('Open the review queue and work reviews')).toEqual(['Yes', 'No', 'No', 'Yes', 'Yes']);
  });
});
