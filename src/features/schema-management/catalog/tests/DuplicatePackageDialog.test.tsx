import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeSchemaServer } from '../../test/fakeSchemaServer';

vi.mock('@syncfusion/ej2-react-popups', () => ({
  DialogComponent: ({ children }: { children?: React.ReactNode }) => <div role="dialog">{children}</div>,
}));

vi.mock('@syncfusion/ej2-react-inputs', () => ({
  TextBoxComponent: ({ id, value, htmlAttributes, input }: { id?: string; value?: string; htmlAttributes?: Record<string, string>; input?: (args: { value?: string }) => void }) => (
    <input id={id} value={value ?? ''} aria-label={htmlAttributes?.['aria-label']} onChange={(event) => input?.({ value: event.target.value })} />
  ),
}));

vi.mock('@syncfusion/ej2-react-dropdowns', () => ({
  DropDownListComponent: ({ id, dataSource, value, htmlAttributes, change }: { id?: string; dataSource?: Array<{ text: string; value: string }>; value?: string; htmlAttributes?: Record<string, string>; change?: (args: { value?: string }) => void }) => (
    <select id={id} aria-label={htmlAttributes?.['aria-label']} value={value ?? ''} onChange={(e) => change?.({ value: e.target.value })}>
      <option value="">Select</option>
      {(dataSource ?? []).map((item) => <option key={item.value} value={item.value}>{item.text}</option>)}
    </select>
  ),
}));

import { DuplicatePackageDialog } from '../components/DuplicatePackageDialog';
import type { SchemaPackageDto } from '../models';

const packageItem: SchemaPackageDto = {
  packageId: 'system-package',
  packageName: 'Invoice Processing',
  documentType: 'Invoice',
  schemaName: 'Invoice Processing',
  schemaVersion: '1.0',
  packageVersion: '1.0.0',
  source: 'System',
  status: 'Enabled',
  updatedBy: 'System',
  updatedDate: '2026-10-10T10:00:00.000Z',
  createdDate: '2026-10-01T10:00:00.000Z',
  fieldCount: 25,
  ruleCount: 5,
  category: 'Invoice',
  businessArea: 'Finance',
  permissions: { canEdit: true, allowedActions: ['edit', 'export', 'duplicate'] },
};

const created = {
  packageId: 'tenant-copy',
  packageName: 'Invoice Processing - Copy',
  packageSource: 'Tenant Defined',
  workspaceRoute: '/admin/schemas/tenant-copy',
  governanceStatus: 'Duplicated',
  permissions: { canEdit: true, allowedActions: ['edit'] },
  sourcePackage: packageItem,
};

describe('DuplicatePackageDialog (Schema.md: Duplicate Existing Schema)', () => {
  let server: ReturnType<typeof installFakeSchemaServer>;
  beforeEach(() => { server = installFakeSchemaServer(); });
  afterEach(() => server.restore());

  it('shows source, the source information card, a " - Copy" name and description, then creates and opens the copy', async () => {
    const onDuplicate = vi.fn().mockResolvedValue(created);
    const onOpenPackage = vi.fn();
    render(<DuplicatePackageDialog packageItem={packageItem} open onClose={vi.fn()} onDuplicate={onDuplicate} onOpenPackage={onOpenPackage} />);

    expect(screen.getByRole('heading', { name: 'Duplicate Existing Schema' })).toBeInTheDocument();
    expect(screen.getByLabelText('Source Schema')).toHaveValue('system-package');
    const card = screen.getByRole('region', { name: 'Source Schema Information' });
    for (const value of ['Invoice Processing', 'Invoice', 'Finance', '1.0', '25', '5']) expect(within(card).getAllByText(value).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByLabelText('New Schema Name')).toHaveValue('Invoice Processing - Copy'));

    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'UK variant' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Duplicate' }));

    await waitFor(() => expect(onDuplicate).toHaveBeenCalledWith(expect.objectContaining({
      sourcePackage: expect.objectContaining({ packageId: 'system-package' }),
      packageName: 'Invoice Processing - Copy',
      description: 'UK variant',
    })));
    expect(onOpenPackage).toHaveBeenCalledWith('/admin/schemas/tenant-copy');
  });

  it('validates the new name before creating the duplicate', async () => {
    const onDuplicate = vi.fn().mockResolvedValue(created);
    render(<DuplicatePackageDialog packageItem={packageItem} open onClose={vi.fn()} onDuplicate={onDuplicate} onOpenPackage={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('New Schema Name'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Duplicate' }));
    expect(await screen.findByText('New Schema Name is required.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('New Schema Name'), { target: { value: 'x'.repeat(101) } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Duplicate' }));
    expect(await screen.findByText('New Schema Name must be 100 characters or fewer.')).toBeInTheDocument();
    expect(onDuplicate).not.toHaveBeenCalled();
  });

  it('closes the controlled dialog when Cancel is clicked', () => {
    const onClose = vi.fn();
    render(<DuplicatePackageDialog packageItem={packageItem} open onClose={onClose} onOpenPackage={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
