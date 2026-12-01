import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@syncfusion/ej2-react-popups', () => ({
  DialogComponent: ({ children }: { children?: React.ReactNode }) => <div role="dialog">{children}</div>,
}));

vi.mock('@syncfusion/ej2-inputs', () => ({
  FormValidator: function () { return { validate: () => true }; },
}));

vi.mock('@syncfusion/ej2-react-inputs', () => ({
  TextBoxComponent: ({ id, value, htmlAttributes, change }: { id?: string; value?: string; htmlAttributes?: Record<string, string>; change?: (args: { value?: string }) => void }) => (
    <input id={id} value={value ?? ''} aria-label={htmlAttributes?.['aria-label']} onChange={(event) => change?.({ value: event.target.value })} />
  ),
}));

vi.mock('@syncfusion/ej2-react-buttons', () => ({
  ButtonComponent: ({ children, onClick, type, disabled }: { children?: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit'; disabled?: boolean }) => <button type={type ?? 'button'} disabled={disabled} onClick={onClick}>{children}</button>,
  CheckBoxComponent: ({ label, checked, change }: { label?: string; checked?: boolean; change?: (args: { checked?: boolean }) => void }) => (
    <label>
      <input type="checkbox" defaultChecked={checked} onChange={(event) => change?.({ checked: event.target.checked })} />
      {label}
    </label>
  ),
}));

import { DuplicatePackageDialog } from '../components/DuplicatePackageDialog';
import type { SchemaPackageDto } from '../models';

const packageItem: SchemaPackageDto = {
  packageId: 'system-package',
  packageName: 'System Package',
  documentType: 'Invoice',
  schemaName: 'Invoice',
  schemaVersion: '1.0',
  packageVersion: '1.0.0',
  source: 'System',
  status: 'Enabled',
  updatedBy: 'System',
  updatedDate: '2026-10-10T10:00:00.000Z',
  createdDate: '2026-10-01T10:00:00.000Z',
  permissions: { canEdit: true, allowedActions: ['edit', 'save', 'delete', 'archive', 'export', 'duplicate'] },
};

describe('DuplicatePackageDialog', () => {
  it('renders duplicate fields/checkboxes and submits duplicate request', async () => {
    const onDuplicate = vi.fn().mockResolvedValue({
      packageId: 'tenant-copy',
      packageName: 'Tenant Copy',
      packageSource: 'Tenant Defined',
      workspaceRoute: '/admin/schemas/tenant-copy',
      governanceStatus: 'Duplicated',
      permissions: { canEdit: true, allowedActions: ['edit'] },
      sourcePackage: packageItem,
    });
    render(<DuplicatePackageDialog packageItem={packageItem} onDuplicate={onDuplicate} onOpenPackage={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Recommended Path: Duplicate this System Package and customize the Tenant Defined copy.')).toBeInTheDocument();
    expect(screen.getByLabelText('Source Package')).toHaveValue('System Package');

    expect(screen.getByLabelText('Package Name')).toHaveValue('System Package Copy');
    expect(screen.getByLabelText('Description')).toBeInTheDocument();

    expect(screen.getByLabelText('Copy Schema')).toBeChecked();
    expect(screen.getByLabelText('Copy Classifier')).toBeChecked();
    expect(screen.getByLabelText('Copy Mapping')).toBeChecked();
    expect(screen.getByLabelText('Copy Validation')).toBeChecked();
    expect(screen.getByLabelText('Copy Documentation')).toBeChecked();
    expect(screen.getByLabelText('Copy Test Assets')).toBeChecked();

    fireEvent.change(screen.getByLabelText('Package Name'), { target: { value: 'Tenant Copy' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Duplicate' }));

    await waitFor(() => {
      expect(onDuplicate).toHaveBeenCalledWith(expect.objectContaining({
        sourcePackage: expect.objectContaining({ packageId: 'system-package' }),
        packageName: 'Tenant Copy',
      }));
    });
  });

  it('closes the controlled dialog when Cancel is clicked', () => {
    const onClose = vi.fn();
    render(<DuplicatePackageDialog packageItem={packageItem} open onClose={onClose} onOpenPackage={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows validation error when all artifact checkboxes are cleared', async () => {
    const onDuplicate = vi.fn().mockResolvedValue({
      packageId: 'tenant-copy',
      packageName: 'Tenant Copy',
      packageSource: 'Tenant Defined',
      workspaceRoute: '/admin/schemas/tenant-copy',
      governanceStatus: 'Duplicated',
      permissions: { canEdit: true, allowedActions: ['edit'] },
      sourcePackage: packageItem,
    });

    render(<DuplicatePackageDialog packageItem={packageItem} onDuplicate={onDuplicate} onOpenPackage={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }));

    fireEvent.click(screen.getByLabelText('Copy Schema'));
    fireEvent.click(screen.getByLabelText('Copy Classifier'));
    fireEvent.click(screen.getByLabelText('Copy Mapping'));
    fireEvent.click(screen.getByLabelText('Copy Validation'));
    fireEvent.click(screen.getByLabelText('Copy Documentation'));
    fireEvent.click(screen.getByLabelText('Copy Test Assets'));

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Duplicate' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Select at least one artifact to copy.');
    expect(onDuplicate).not.toHaveBeenCalled();
  });
});
